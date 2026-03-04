// src/routes/migration.js

// Importa el Router de Express usando CommonJS.
const { Router } = require("express");

// Importa la función de servicio que ejecuta la lógica de migración CSV → PostgreSQL + Mongo.
const { runMigration } = require("../services/migrationService");

// Crea una instancia de router para agrupar las rutas relacionadas con migraciones.
const router = Router();

// POST /api/migration
// Esta ruta dispara el proceso de migración.
// No implementa lógica aquí, solo delega al servicio runMigration.
router.post("/", runMigration);

// Exporta el router para montarlo en app.js bajo el prefijo /api/migration.
module.exports = router;

/*
Cómo explicarlo en la sustentación
Esta ruta es el punto de entrada HTTP para la migración: desde Postman o un frontend se hace POST /api/migration y eso dispara todo el proceso ETL.

El archivo sigue el principio de separación de responsabilidades: la ruta solo recibe la petición y delega la lógica compleja al servicio migrationService.runMigration, manteniendo las rutas muy delgadas.
 */