// src/services/productService.js
const pool = require("../config/postgres");
const AuditLog = require("../models/auditLog");

// Consulta base que une productos con su categoría y proveedor.
// Así obtenemos toda la información necesaria del producto en una sola consulta.
const SQL_BASE = `
    SELECT p.id_product, p.sku, p.name, p.unit_price,
           c.id_category, c.name AS category,
           s.id_supplier, s.name AS supplier
    FROM products p
             JOIN categories c ON c.id_category = p.id_category
             JOIN suppliers  s ON s.id_supplier = p.id_supplier
`;

// GET /api/products
// Lista productos con filtros opcionales por categoría y proveedor, y ordenamiento por precio.
async function getAll(req, res, next) {
    try {
        const { category, supplier, sort } = req.query;
        let where = [];
        let params = [];
        let idx = 1;

        // Filtro por categoría (comparación case-insensitive).
        if (category) {
            where.push(`LOWER(c.name) = LOWER($${idx++})`);
            params.push(category);
        }
        // Filtro por proveedor (case-insensitive).
        if (supplier) {
            where.push(`LOWER(s.name) = LOWER($${idx++})`);
            params.push(supplier);
        }

        // Construcción dinámica del WHERE con parámetros.
        let sql = SQL_BASE;
        if (where.length) sql += ` WHERE ${where.join(" AND ")}`;

        // Ordenamiento por precio asc/desc o por id por defecto.
        if (sort === "price_asc") sql += " ORDER BY p.unit_price ASC";
        else if (sort === "price_desc") sql += " ORDER BY p.unit_price DESC";
        else sql += " ORDER BY p.id_product ASC";

        const { rows } = await pool.query(sql, params);
        res.json({ ok: true, count: rows.length, data: rows });
    } catch (err) {
        next(err);
    }
}

// GET /api/products/:id
// Busca un producto por id; si no existe, responde 404.
async function getById(req, res, next) {
    try {
        const { id } = req.params;
        const { rows } = await pool.query(`${SQL_BASE} WHERE p.id_product = $1`, [id]);
        if (!rows.length) {
            return res.status(404).json({ ok: false, error: "Product not found" });
        }
        res.json({ ok: true, data: rows[0] });
    } catch (err) {
        next(err);
    }
}

// POST /api/products
// Crea un producto nuevo, valida campos obligatorios y maneja conflicto de SKU duplicado.
// Después de insertar, registra un AuditLog con acción CREATE y snapshot del producto creado.
async function create(req, res, next) {
    try {
        const { sku, name, unit_price, id_category, id_supplier } = req.body;

        // Validación de campos requeridos.
        if (!sku || !name || unit_price == null || !id_category || !id_supplier) {
            return res.status(400).json({
                ok: false,
                error: "Missing required fields: sku, name, unit_price, id_category, id_supplier",
            });
        }

        // Inserción del producto en PostgreSQL.
        const { rows } = await pool.query(
            `INSERT INTO products (sku, name, unit_price, id_category, id_supplier)
             VALUES ($1, $2, $3, $4, $5)
                 RETURNING *`,
            [sku, name, unit_price, id_category, id_supplier]
        );

        const created = rows[0];

        // Registro de auditoría en MongoDB.
        await AuditLog.create({
            entity: "product",
            action: "CREATE",
            entity_id: created.id_product,
            snapshot: created,
            performed_by: req.headers["x-user"] || "anonymous",
            metadata: { ip: req.ip },
        });

        res.status(201).json({ ok: true, data: created });
    } catch (err) {
        // Código 23505 = violación de UNIQUE (SKU duplicado).
        if (err.code === "23505") {
            return res.status(409).json({ ok: false, error: "Product with this SKU already exists" });
        }
        next(err);
    }
}

// PUT /api/products/:id
// Actualiza parcialmente un producto usando COALESCE, y registra un AuditLog con el estado anterior.
async function update(req, res, next) {
    try {
        const { id } = req.params;
        const { sku, name, unit_price, id_category, id_supplier } = req.body;

        // Se obtiene el estado actual del producto para el snapshot de auditoría.
        const existing = await pool.query("SELECT * FROM products WHERE id_product = $1", [id]);
        if (!existing.rows.length) {
            return res.status(404).json({ ok: false, error: "Product not found" });
        }

        // Actualización parcial: solo se cambian los campos enviados.
        const { rows } = await pool.query(
            `UPDATE products SET
               sku = COALESCE($1, sku),
               name = COALESCE($2, name),
               unit_price = COALESCE($3, unit_price),
               id_category = COALESCE($4, id_category),
               id_supplier = COALESCE($5, id_supplier)
             WHERE id_product = $6
             RETURNING *`,
            [sku, name, unit_price, id_category, id_supplier, id]
        );

        const snapshot = existing.rows[0];

        // Log de auditoría con el estado previo.
        await AuditLog.create({
            entity: "product",
            action: "UPDATE",
            entity_id: id,
            snapshot,
            performed_by: req.headers["x-user"] || "anonymous",
            metadata: { ip: req.ip },
        });

        res.json({ ok: true, data: rows[0] });
    } catch (err) {
        if (err.code === "23505") {
            return res.status(409).json({ ok: false, error: "SKU already in use" });
        }
        next(err);
    }
}

// DELETE /api/products/:id
// Elimina el producto (y sus order_items relacionados) y registra un AuditLog con el snapshot antes de borrar.
async function remove(req, res, next) {
    try {
        const { id } = req.params;

        // Se trae el producto con joins para tener un snapshot más completo.
        const existing = await pool.query(
            `${SQL_BASE} WHERE p.id_product = $1`,
            [id]
        );
        if (!existing.rows.length) {
            return res.status(404).json({ ok: false, error: "Product not found" });
        }

        const snapshot = existing.rows[0];

        // Eliminación de ítems de orden asociados y luego del producto.
        await pool.query("DELETE FROM order_items WHERE id_product = $1", [id]);
        await pool.query("DELETE FROM products WHERE id_product = $1", [id]);

        // Log de auditoría para la acción DELETE.
        await AuditLog.create({
            entity: "product",
            action: "DELETE",
            entity_id: id,
            snapshot,
            performed_by: req.headers["x-user"] || "anonymous",
            metadata: { ip: req.ip },
        });

        res.json({
            ok: true,
            message: "Product deleted and audit log recorded",
            deleted: snapshot,
        });
    } catch (err) {
        next(err);
    }
}

module.exports = { getAll, getById, create, update, remove };

/*
Cómo explicarlo en la sustentación
Este servicio conecta PostgreSQL (modelo transaccional) con MongoDB (auditoría): cada operación CRUD sobre productos genera un AuditLog con snapshot del estado antes o después del cambio.

getAll demuestra filtros combinables por categoría y proveedor, usando SQL parametrizado y orden dinámico por precio, lo cual evita inyección SQL y soporta consultas flexibles.

Las operaciones create, update y remove manejan errores de negocio claros (400 por campos faltantes, 404 por no encontrado, 409 por violación de UNIQUE) y luego delegan cualquier otro error al errorHandler, manteniendo respuestas consistentes.
 */