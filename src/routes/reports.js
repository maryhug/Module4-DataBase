// src/routes/reports.js

// Importa el Router de Express para agrupar las rutas relacionadas con reportes.
const { Router } = require("express");

// Importa el servicio que contiene la lógica para generar los distintos reportes.
const ctrl = require("../services/reportService");

// Crea una instancia de router.
const router = Router();

// GET /api/reports/suppliers
// Devuelve un análisis de proveedores (por ejemplo, volumen de órdenes, productos suministrados, etc.).
router.get("/suppliers", ctrl.supplierAnalysis);

// GET /api/reports/customers/:id/history
// Devuelve el historial de un cliente específico (órdenes, compras, comportamiento, etc.).
router.get("/customers/:id/history", ctrl.customerHistory);

// GET /api/reports/top-products
// Devuelve los productos top (por ejemplo más vendidos) agrupados por categoría.
router.get("/top-products", ctrl.topProductsByCategory);

// GET /api/reports/audit-logs
// Devuelve logs de auditoría (consultando la colección de AuditLog en MongoDB).
router.get("/audit-logs", ctrl.getAuditLogs);

// Exporta el router para montarlo en app.js bajo el prefijo /api/reports.
module.exports = router;

/*
Cómo explicarlo en la sustentación
Este router agrupa endpoints de reporting/BI, separados de las rutas CRUD transaccionales, lo que refleja una capa de analítica sobre los datos operacionales.

Cada ruta apunta a una función específica en reportService (supplierAnalysis, customerHistory, topProductsByCategory, getAuditLogs), que probablemente combina consultas en PostgreSQL (para datos de negocio) y MongoDB (para logs de auditoría).
 */