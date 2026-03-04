// src/services/migrationService.js
const fs = require("fs");
const path = require("path");
const csv = require("csv-parser");
const pool = require("../config/postgres");
const MigrationLog = require("../models/migrationLog");

// DDL para crear tablas y relaciones, con índices para mejorar rendimiento en joins y búsquedas frecuentes.
const DDL = `
    CREATE TABLE IF NOT EXISTS categories (
        id_category   SERIAL PRIMARY KEY,
        name          VARCHAR(100) NOT NULL UNIQUE,
        created_at    TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS suppliers (
        id_supplier   SERIAL PRIMARY KEY,
        name          VARCHAR(255) NOT NULL,
        email         VARCHAR(255) NOT NULL UNIQUE,
        created_at    TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS products (
        id_product    SERIAL PRIMARY KEY,
        sku           VARCHAR(50)  NOT NULL UNIQUE,
        name          VARCHAR(255) NOT NULL,
        unit_price    NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
        id_category   INT NOT NULL REFERENCES categories(id_category),
        id_supplier   INT NOT NULL REFERENCES suppliers(id_supplier),
        created_at    TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS customers (
        id_customer   SERIAL PRIMARY KEY,
        name          VARCHAR(255) NOT NULL,
        email         VARCHAR(255) NOT NULL UNIQUE,
        address       TEXT,
        phone         VARCHAR(20),
        created_at    TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS orders (
        id_order         SERIAL PRIMARY KEY,
        transaction_code VARCHAR(50) NOT NULL UNIQUE,
        order_date       DATE NOT NULL,
        id_customer      INT NOT NULL REFERENCES customers(id_customer),
        created_at       TIMESTAMP DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS order_items (
        id_order_item   SERIAL PRIMARY KEY,
        id_order        INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
        id_product      INT NOT NULL REFERENCES products(id_product),
        quantity        INT NOT NULL CHECK (quantity > 0),
        unit_price      NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
        total_line      NUMERIC(14,2) NOT NULL CHECK (total_line >= 0),
        created_at      TIMESTAMP DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_products_category   ON products(id_category);
    CREATE INDEX IF NOT EXISTS idx_products_supplier   ON products(id_supplier);
    CREATE INDEX IF NOT EXISTS idx_orders_customer     ON orders(id_customer);
    CREATE INDEX IF NOT EXISTS idx_order_items_order   ON order_items(id_order);
    CREATE INDEX IF NOT EXISTS idx_order_items_product ON order_items(id_product);
`;
console.log("(OK) DDL for migration\n");

// Función genérica para obtener o crear un registro basado en una columna única (evita duplicados).
// Devuelve el registro encontrado/insertado y un flag "created" para saber si se insertó o ya existía.
async function getOrCreate(table, uniqueCol, uniqueVal, insertCols, insertVals) {
    const select = await pool.query(
        `SELECT * FROM ${table} WHERE ${uniqueCol} = $1`,
        [uniqueVal]
    );
    if (select.rows.length > 0) return { row: select.rows[0], created: false };

    const placeholders = insertVals.map((_, i) => `$${i + 1}`).join(", ");
    const insert = await pool.query(
        `INSERT INTO ${table} (${insertCols.join(", ")}) VALUES (${placeholders}) RETURNING *`,
        insertVals
    );
    return { row: insert.rows[0], created: true };
}

// Handler principal de la ruta POST /api/migration.
// Ejecuta la migración desde el CSV hacia PostgreSQL y registra un log detallado en MongoDB.
async function runMigration(_req, res, next) {
    const startTime = Date.now();

    // Resuelve la ruta absoluta del CSV a partir de la variable de entorno o un valor por defecto.
    const csvPath = path.resolve(process.env.CSV_PATH || "./data/AM-prueba-desempeno-data_m4.csv");

    // Valida que el archivo exista antes de iniciar la migración.
    if (!fs.existsSync(csvPath)) {
        return res.status(400).json({ ok: false, error: `CSV not found: ${csvPath}` });
    }

    const rows = [];   // Aquí se cargarán todas las filas del CSV.
    const errors = []; // Aquí se registran errores por fila (para el log en Mongo).
    const counters = {
        inserted: { categories: 0, suppliers: 0, products: 0, customers: 0, orders: 0, order_items: 0 },
        skipped:  { categories: 0, suppliers: 0, products: 0, customers: 0, orders: 0 },
    };

    try {
        // Asegura que el esquema de tablas e índices exista antes de insertar datos.
        await pool.query(DDL);

        // Lee el archivo CSV en streaming y va acumulando cada fila en el arreglo rows.
        await new Promise((resolve, reject) => {
            fs.createReadStream(csvPath)
                .pipe(csv())
                .on("data", (row) => rows.push(row))
                .on("end", resolve)
                .on("error", reject);
        });

        // Recorre cada fila del CSV y la transforma en inserciones/consultas SQL.
        for (let i = 0; i < rows.length; i++) {
            const r = rows[i];
            try {
                // 1. Categoría: se busca por nombre, si no existe se crea.
                const { row: cat, created: catNew } = await getOrCreate(
                    "categories", "name", r.product_category,
                    ["name"], [r.product_category]
                );
                catNew ? counters.inserted.categories++ : counters.skipped.categories++;

                // 2. Proveedor: se busca por email, si no existe se crea.
                const { row: sup, created: supNew } = await getOrCreate(
                    "suppliers", "email", r.supplier_email,
                    ["name", "email"], [r.supplier_name, r.supplier_email]
                );
                supNew ? counters.inserted.suppliers++ : counters.skipped.suppliers++;

                // 3. Producto: se busca por SKU; se crea si no existe.
                const cleanPrice = parseFloat(r.unit_price) || 0;
                const { row: prod, created: prodNew } = await getOrCreate(
                    "products", "sku", r.product_sku,
                    ["sku", "name", "unit_price", "id_category", "id_supplier"],
                    [r.product_sku, r.product_name, cleanPrice, cat.id_category, sup.id_supplier]
                );
                prodNew ? counters.inserted.products++ : counters.skipped.products++;

                // 4. Cliente: se busca por email; se crea si no existe.
                const { row: cust, created: custNew } = await getOrCreate(
                    "customers", "email", r.customer_email,
                    ["name", "email", "address", "phone"],
                    [r.customer_name, r.customer_email, r.customer_address, r.customer_phone]
                );
                custNew ? counters.inserted.customers++ : counters.skipped.customers++;

                // 5. Orden: se busca por transaction_code; se crea si no existe.
                const orderDate = r.date || new Date().toISOString().slice(0, 10);
                const { row: order, created: ordNew } = await getOrCreate(
                    "orders", "transaction_code", r.transaction_id,
                    ["transaction_code", "order_date", "id_customer"],
                    [r.transaction_id, orderDate, cust.id_customer]
                );
                ordNew ? counters.inserted.orders++ : counters.skipped.orders++;

                // 6. Ítem de orden: siempre se inserta, ligado a la orden y al producto.
                const qty = parseInt(r.quantity, 10) || 1;
                const totalLine = parseFloat(r.total_line_value) || cleanPrice * qty;

                await pool.query(
                    `INSERT INTO order_items (id_order, id_product, quantity, unit_price, total_line)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [order.id_order, prod.id_product, qty, cleanPrice, totalLine]
                );
                counters.inserted.order_items++;
            } catch (rowErr) {
                // Si hay un error en esta fila (FK, dato inválido, etc.), se registra para el log.
                // i + 2 porque típicamente la fila 1 es el header del CSV.
                errors.push({ row: i + 2, message: rowErr.message });
            }
        }

        // Calcula la duración total de la migración.
        const duration = Date.now() - startTime;

        // Determina el estado global según la cantidad de errores.
        const status =
            errors.length === 0
                ? "success"
                : errors.length < rows.length
                    ? "partial"
                    : "failed";

        // Guarda un documento de log de migración en MongoDB con el resumen completo.
        const log = await MigrationLog.create({
            filename: path.basename(csvPath),
            total_rows: rows.length,
            inserted: counters.inserted,
            skipped_duplicates: counters.skipped,
            errors,
            duration_ms: duration,
            status,
        });

        // Respuesta HTTP resumida para el cliente (Postman / frontend).
        res.status(200).json({
            ok: true,
            message: `Migration ${status}: ${rows.length} rows processed in ${duration}ms`,
            summary: {
                inserted: counters.inserted,
                skipped_duplicates: counters.skipped,
            },
            errors_count: errors.length,
            errors_sample: errors.slice(0, 5),
            migration_log_id: log._id,
        });
    } catch (err) {
        // Si ocurre un error general, se delega al middleware de manejo de errores.
        next(err);
    }
}

module.exports = { runMigration };

/*
Cómo explicar este archivo en la sustentación
Este servicio implementa todo el flujo de migración CSV → modelo relacional normalizado en PostgreSQL usando pg y csv-parser, y registra un resumen detallado de la corrida en MongoDB con el modelo MigrationLog.

La función getOrCreate evita duplicados en tablas maestras (categorías, proveedores, productos, clientes, órdenes) buscando por una columna única y solo insertando si no existe, lo que hace que la migración sea idempotente respecto a esos registros.

El DDL embebido crea tablas, relaciones y índices para soportar las consultas de negocio posteriores (por categoría, proveedor, cliente, producto, etc.), mostrando que el servicio no solo inserta datos sino que garantiza el esquema necesario para la aplicación.

Al final, se calcula el status (success, partial, failed), se persisten métricas (contadores, errores, duración) en MongoDB y se devuelve una respuesta JSON clara para usar en la presentación y las pruebas en Postman.
*/