// src/routes/products.js

// Importa el Router de Express para agrupar las rutas relacionadas con productos.
const { Router } = require("express");

// Importa el controlador/servicio que contiene la lógica de negocio de productos.
const ctrl = require("../services/productService");

// Crea una instancia de router.
const router = Router();

// GET /api/products
// Devuelve la lista de productos (delegado a ctrl.getAll).
router.get("/", ctrl.getAll);

// GET /api/products/:id
// Devuelve un producto específico por su identificador.
router.get("/:id", ctrl.getById);

// POST /api/products
// Crea un nuevo producto con los datos enviados en el body.
router.post("/", ctrl.create);

// PUT /api/products/:id
// Actualiza un producto existente identificado por :id.
router.put("/:id", ctrl.update);

// DELETE /api/products/:id
// Elimina un producto por su identificador.
router.delete("/:id", ctrl.remove);

// Exporta el router para ser montado en app.js bajo el prefijo /api/products.
module.exports = router;

/*
Cómo explicarlo en la sustentación
Es un enrutador REST completo para productos: implementa las 5 operaciones CRUD estándar (listar, obtener por id, crear, actualizar y eliminar).

Las rutas son muy delgadas porque delegan la lógica de negocio a productService, siguiendo el patrón controlador/servicio y separando HTTP de la lógica de acceso a datos.
 */