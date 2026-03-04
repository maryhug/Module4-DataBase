// src/models/migrationLog.js
const mongoose = require("mongoose");

// Esquema para registrar el resultado de cada ejecución de migración desde CSV a PostgreSQL.
const migrationLogSchema = new mongoose.Schema(
    {
        // Nombre del archivo CSV procesado (sirve para trazabilidad).
        filename: { type: String, required: true },

        // Total de filas leídas del CSV (antes de filtrar o validar).
        total_rows: { type: Number, required: true },

        // Contadores de filas insertadas por cada tabla de PostgreSQL.
        inserted: {
            categories: Number,
            suppliers: Number,
            products: Number,
            customers: Number,
            orders: Number,
            order_items: Number,
        },

        // Contadores de filas que se ignoraron por ser duplicados (según tus reglas de unicidad).
        skipped_duplicates: {
            categories: Number,
            suppliers: Number,
            products: Number,
            customers: Number,
            orders: Number,
        },

        // Lista de errores fila a fila (ej: FK inválida, dato faltante, etc.).
        // Cada error guarda el número de fila en el CSV y un mensaje explicando el problema.
        errors: [{
            row: Number,
            message: String,
        }],

        // Duración total de la migración en milisegundos.
        duration_ms: Number,

        // Estado global de la migración: éxito total, parcial o fallo.
        status: {
            type: String,
            enum: ["success", "partial", "failed"],
            default: "success",
        },
    },
    {
        // createdAt y updatedAt automáticos para saber cuándo se ejecutó la migración.
        timestamps: true,
    }
);

module.exports = mongoose.model("MigrationLog", migrationLogSchema);

/*
Cómo explicarlo en la sustentación
Es un log operacional de las migraciones: no es dato de negocio, sino metadata técnica sobre cada corrida del proceso ETL CSV → PostgreSQL, aprovechando la flexibilidad de documentos Mongo para anidar contadores y errores.

Usas subdocumentos embebidos para inserted, skipped_duplicates y el array errors, lo cual es un patrón soportado y habitual en Mongoose para agrupar métricas relacionadas dentro de un mismo documento.

Guardas status como success | partial | failed, lo que permite construir fácilmente reportes de calidad de migración (por ejemplo, porcentaje de migraciones exitosas) y filtrar rápido las corridas problemáticas.

Habilitas timestamps: true para tener createdAt sin esfuerzo y poder ordenar las migraciones por fecha o filtrar por rango de tiempo.
 */