// src/models/auditLog.js
const mongoose = require("mongoose");

// Esquema para guardar logs de auditoría de cambios en entidades del sistema.
// Permite saber qué se hizo, sobre qué entidad, con qué datos y por quién.
const auditLogSchema = new mongoose.Schema(
    {
        // Tipo de entidad afectada (producto, cliente, proveedor, etc.).
        // Se restringe a un conjunto fijo de valores para evitar errores de escritura.
        entity: {
            type: String,
            required: true,
            enum: ["product", "customer", "supplier", "order", "order_item", "category"],
        },

        // Acción realizada sobre la entidad (crear, actualizar, eliminar).
        // Se guarda siempre en mayúsculas para mantener un formato consistente.
        action: {
            type: String,
            required: true,
            enum: ["DELETE", "UPDATE", "CREATE"],
            set: (v) => (v ? String(v).toUpperCase() : v),
        },

        // Identificador de la entidad afectada.
        // Se usa Mixed para permitir distintos tipos (number, string, ObjectId, etc.).
        entity_id: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },

        // Snapshot completo de la entidad en el momento de la operación.
        // Mixed permite guardar estructuras flexibles (objetos anidados, arrays, etc.).
        snapshot: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },

        // Quién realizó la operación; por defecto "system" si viene de procesos automáticos.
        performed_by: {
            type: String,
            default: "system",
        },

        // Campo flexible para información adicional (IP, motivo, requestId, etc.).
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
    },
    {
        // Agrega automáticamente createdAt y updatedAt al documento de log.
        timestamps: true,
    }
);

// Índice compuesto para consultas rápidas por entidad y acción (ej: todos los DELETE de product).
auditLogSchema.index({ entity: 1, action: 1 });

// Índice por fecha de creación para obtener rápidamente logs recientes.
auditLogSchema.index({ createdAt: -1 });

// Modelo AuditLog basado en el esquema anterior.
module.exports = mongoose.model("AuditLog", auditLogSchema);


/*
Puntos para la sustentación
Estás usando un esquema especializado para auditoría, separado de las tablas SQL de negocio, lo que permite guardar cambios históricos sin romper la normalización del modelo relacional.

Usas timestamps: true para que Mongoose gestione automáticamente createdAt y updatedAt, clave para ordenar y filtrar logs por tiempo.

Aprovechas el tipo Schema.Types.Mixed en entity_id, snapshot y metadata, lo que da flexibilidad para guardar cualquier estructura de datos de distintas entidades sin tener que migrar el esquema de Mongo cada vez.

Estandarizas el campo action en mayúsculas mediante un setter, que es un patrón recomendado en Mongoose para normalizar strings en el momento de guardar.

Definiste índices en { entity, action } y en createdAt para acelerar reportes típicos: por ejemplo “todas las operaciones DELETE sobre products en la última semana”.
 */