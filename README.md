# MegaStore Global API

API backend construida con Node.js y Express que toma un archivo CSV plano de datos de ventas y lo transforma en un modelo relacional normalizado en PostgreSQL, complementado con logs de migración y auditoría en MongoDB.

El proyecto demuestra:

- Modelado relacional en 3FN para un dominio de tipo e-commerce.
- Migración idempotente de CSV → PostgreSQL con registro detallado.
- Persistencia híbrida: PostgreSQL para datos de negocio, MongoDB para logs de migración y auditoría.
- Endpoints REST para operaciones CRUD y reportes de negocio.

---

## 1. Visión general de la arquitectura

### Tecnologías

- **Node.js + Express**: capa HTTP de la API.
- **PostgreSQL**: base de datos transaccional principal (esquema normalizado).
- **MongoDB + Mongoose**:
    - Colección `MigrationLog` para resúmenes de cada corrida ETL.
    - Colección `AuditLog` para trazabilidad de cambios en los datos.
- **csv-parser**: lector de CSV en modo streaming.
- **pg**: driver de PostgreSQL con pool de conexiones.

### Flujo general

1. Se provee un archivo CSV (`AM-prueba-desempeno-data_m4.csv`).
2. `POST /api/migration`:
    - Garantiza que el esquema de PostgreSQL exista.
    - Lee y procesa cada fila del CSV.
    - Puebla las tablas normalizadas en PostgreSQL.
    - Registra un log detallado de la migración en MongoDB.
3. Las operaciones CRUD sobre productos (`/api/products`) generan logs de auditoría en MongoDB.
4. Los endpoints de reportes (`/api/reports`) consultan PostgreSQL y MongoDB para exponer información de negocio y auditoría.

---

## 2. Estructura del proyecto

```text
PruebaDB/
├── src/
│   ├── config/
│   │   ├── env.js
│   │   ├── postgres.js                  
│   │   └── mongodb.js               
│   ├── models/
│   │   ├── auditLog.js            
│   │   └── migrationLog.js        
│   ├── services/
│   │   ├── migrationService.js 
│   │   ├── productService.js   
│   │   └── reportService.js   
│   ├── routes/
│   │   ├── customer.js
│   │   ├── migration.js
│   │   ├── products.js
│   │   └── reports.js
│   ├── middleware/
│   │   └── errorHandler.js
│   └── app.js                    
├── sql/
│   └── schema.sql                
├── docs/
│   ├── AM-prueba-desempeno-data_m4.csv 
│   ├── DER.svg
│   └── Prueba de desempeño M4.pdf
├── postman/
│   └── MegaStore_Global.postman_collection.json
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

---

## 3. Modelo relacional (PostgreSQL)

El archivo `schema.sql` define un esquema clásico de e-commerce en 3FN:

### Tablas de catálogo

- **categories**: categorías de productos (`id_category`, `name`).
- **suppliers**: proveedores (`id_supplier`, `name`, `email`).
- **products**: productos (`id_product`, `sku`, `name`, `unit_price`, `id_category`, `id_supplier`).
- **customers**: clientes (`id_customer`, `name`, `email`, `address`, `phone`).

### Tablas transaccionales

- **orders**: encabezado de orden (`id_order`, `transaction_code`, `order_date`, `id_customer`).
- **order_items**: líneas de orden (`id_order_item`, `id_order`, `id_product`, `quantity`, `unit_price`, `total_line`).

### Restricciones e integridad

Restricciones `UNIQUE` en:

- `categories.name`
- `suppliers.email`
- `products.sku`
- `customers.email`
- `orders.transaction_code`

Restricciones `CHECK` para garantizar:

- `unit_price >= 0`
- `quantity > 0`
- `total_line >= 0`

Llaves foráneas:

- `products.id_category → categories.id_category`
- `products.id_supplier → suppliers.id_supplier`
- `orders.id_customer → customers.id_customer`
- `order_items.id_order → orders.id_order ON DELETE CASCADE`
- `order_items.id_product → products.id_product`

### Índices

Creados para optimizar los joins y filtros más frecuentes:

- `products(id_category)`
- `products(id_supplier)`
- `orders(id_customer)`
- `order_items(id_order)`
- `order_items(id_product)`

### Vistas de BI

Definidas para simplificar consultas analíticas:

- **vw_product_revenue**: revenue y cantidad vendida por producto y categoría.
- **vw_supplier_inventory**: total de productos, ítems y valor por proveedor.
- **vw_customer_summary**: total de órdenes y total gastado por cliente.

Estas vistas corresponden directamente con los endpoints del servicio de reportes.

---

## 4. Modelos en MongoDB

### MigrationLog

`src/models/migrationLog.js` guarda el resultado de cada corrida de migración:

| Campo | Descripción |
|---|---|
| `filename` | Nombre del archivo CSV procesado |
| `total_rows` | Total de filas leídas |
| `inserted` | Contadores por tabla (`categories`, `suppliers`, `products`, `customers`, `orders`, `order_items`) |
| `skipped_duplicates` | Registros omitidos por ser duplicados |
| `errors` | Arreglo de `{ row, message }` con errores por fila |
| `duration_ms` | Duración total de la migración |
| `status` | `"success"` \| `"partial"` \| `"failed"` |
| `createdAt` / `updatedAt` | Gestionados automáticamente por Mongoose |

### AuditLog

`src/models/auditLog.js` registra la trazabilidad de cambios:

| Campo | Descripción |
|---|---|
| `entity` | `"product"` \| `"customer"` \| `"supplier"` \| `"order"` \| `"order_item"` \| `"category"` |
| `action` | `"CREATE"` \| `"UPDATE"` \| `"DELETE"` (siempre en mayúsculas) |
| `entity_id` | Identificador del registro afectado |
| `snapshot` | Estado completo del registro antes o después del cambio |
| `performed_by` | Usuario o proceso que realizó la operación (por defecto `"system"`) |
| `metadata` | Información adicional flexible (IP, requestId, etc.) |

Índices en `{ entity, action }` y `{ createdAt }` para consultas rápidas.

---

## 5. Servicio de migración

### Endpoint

```
POST /api/migration
```
→ `src/routes/migration.js` → `migrationService.runMigration`

### Lógica del proceso (`migrationService.js`)

1. Resuelve la ruta del CSV desde `process.env.CSV_PATH` (por defecto `./data/AM-prueba-desempeno-data_m4.csv`).
2. Valida que el archivo exista; si no, retorna `400`.
3. Ejecuta el DDL para crear tablas, relaciones, índices y vistas si no existen.
4. Lee el CSV con `csv-parser` y carga todas las filas en un arreglo en memoria.
5. Por cada fila, usa la función `getOrCreate` para obtener o insertar según el caso:
    - `categories` por `name`.
    - `suppliers` por `email`.
    - `products` por `sku`.
    - `customers` por `email`.
    - `orders` por `transaction_code`.
    - Inserta un registro en `order_items` con `quantity`, `unit_price` y `total_line` validados.
6. Actualiza contadores de `inserted` y `skipped`, y captura errores por fila.
7. Calcula la duración total y el estado global:
    - `success`: sin errores.
    - `partial`: algunos errores pero no todos.
    - `failed`: todas las filas fallaron.
8. Crea un documento `MigrationLog` en MongoDB con el resumen completo.
9. Retorna una respuesta JSON con estado global, duración, total de filas, contadores de insertados vs omitidos, `errors_count`, una muestra de hasta 5 errores y el `migration_log_id`.

---

## 6. Servicio de productos y auditoría

### Endpoints de productos

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/products` | Listar todos los productos |
| `GET` | `/api/products/:id` | Obtener producto por ID |
| `POST` | `/api/products` | Crear producto |
| `PUT` | `/api/products/:id` | Actualizar producto |
| `DELETE` | `/api/products/:id` | Eliminar producto |

Todos los endpoints usan una consulta SQL base que une `products`, `categories` y `suppliers`.

### Filtros y ordenamiento

`getAll` acepta los siguientes query params:

- `?category=<nombre>` — filtro por categoría (insensible a mayúsculas/minúsculas).
- `?supplier=<nombre>` — filtro por proveedor (insensible a mayúsculas/minúsculas).
- `?sort=price_asc` / `?sort=price_desc` — ordenamiento por precio.

Los filtros usan SQL parametrizado para prevenir inyección SQL.

### Validación y errores

- **create**: valida campos obligatorios (`sku`, `name`, `unit_price`, `id_category`, `id_supplier`). Retorna `400` si falta algún campo. Maneja el error de constraint `UNIQUE` de PostgreSQL (code `23505`) como `409 Conflict`.
- **getById**, **update** y **remove**: retornan `404` si el producto no existe.
- Cualquier otro error se delega al middleware global `errorHandler`.

### Registro de auditoría

- **create**: registra acción `CREATE` con el snapshot del producto recién creado.
- **update**: lee el estado actual, luego de actualizar registra acción `UPDATE` con el snapshot anterior.
- **remove**: trae el producto con joins para un snapshot completo, elimina los `order_items` relacionados y el producto, y registra acción `DELETE` con el snapshot previo.

Cada log incluye `performed_by` (del header `x-user`) y `metadata.ip` de la petición.

---

## 7. Servicio de reportes

Endpoints bajo `/api/reports`:

| Endpoint | Descripción |
|---|---|
| `GET /api/reports/suppliers` | Agrupa por proveedor: cantidad de productos distintos, ítems vendidos y valor total |
| `GET /api/reports/customers/:id/history` | Historial detallado de órdenes del cliente con totales |
| `GET /api/reports/top-products?category=<nombre>` | Productos más vendidos en una categoría por cantidad y revenue |
| `GET /api/reports/audit-logs?entity=&action=&limit=` | Filtra `AuditLog` por `entity` y `action`, ordenado por `createdAt` desc (por defecto 50 resultados) |

Todos estos endpoints son de solo lectura y muestran cómo el modelo SQL y los logs de auditoría sirven para analítica y monitoreo.

---

## 8. Manejo de errores

`src/middleware/errorHandler.js` centraliza el manejo de errores:

- Firma `(err, req, res, next)` para que Express lo reconozca como middleware de error.
- Registra el error completo en consola del servidor.
- Usa `err.statusCode` si existe; de lo contrario responde con `500`.
- Retorna siempre JSON con `{ ok: false, error: <mensaje> }`.

---

## 9. Configuración de entorno

La configuración está centralizada en `src/config/env.js`:

| Variable | Por defecto |
|---|---|
| `PORT` | `3000` |
| `DATABASE_URL` | — |
| `MONGODB_URI` | `mongodb://localhost:27017` |
| `MONGODB_DB` | `perfomanceTest` |
| `CSV_PATH` | `./data/AM-prueba-desempeno-data_m4.csv` |

Ejemplo de archivo `.env`:

```env
PORT=3000
DATABASE_URL=postgres://usuario:contraseña@localhost:5432/megastore
MONGODB_URI=mongodb://localhost:27017
MONGODB_DB=perfomanceTest
CSV_PATH=./data/AM-prueba-desempeno-data_m4.csv
```

---

## 10. Ejecutar el proyecto

### 1. Instalar dependencias

```bash
npm install
```

### 2. Iniciar PostgreSQL y MongoDB

Asegúrate de que ambas bases de datos estén corriendo y accesibles con los valores definidos en tu `.env`.

### 3. Ejecutar `schema.sql` (opcional pero recomendado)

Puedes aplicar el esquema manualmente o dejarlo en manos del servicio de migración que ejecuta el mismo DDL.

```bash
psql "$DATABASE_URL" -f schema.sql
```

### 4. Iniciar la API

```bash
node src/app.js
```

El servidor quedará disponible en `http://localhost:<PORT>`.

---

## 11. Pruebas en Postman

### Health check

```
GET http://localhost:3000/api/health
```

### Ejecutar migración

```
POST http://localhost:3000/api/migration
```

### CRUD de productos

```
GET    /api/products
GET    /api/products/:id
POST   /api/products
PUT    /api/products/:id
DELETE /api/products/:id
```

### Reportes

```
GET /api/reports/suppliers
GET /api/reports/customers/:id/history
GET /api/reports/top-products?category=Electronics
GET /api/reports/audit-logs?entity=product&action=UPDATE&limit=20
```

> Puedes incluir el header `x-user: admin` en las peticiones de productos para que quede registrado en los logs de auditoría.