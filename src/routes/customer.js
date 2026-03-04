// src/routes/customer.js

// Importa el Router de Express usando la sintaxis de módulos ES.
// Con Router se agrupan las rutas relacionadas con "customers" en un módulo separado.
import { Router } from 'express';
const router = Router();

// GET /customers/
// Ruta de prueba que responde con un JSON simple.
// Demuestra que el módulo de rutas está configurado y responde correctamente.
router.get('/', (req, res) =>
    res.json({ message: 'Courses routes working!' })
);

// POST /customers/
// Ruta de prueba para crear un recurso (aquí simula la creación de un "course").
// Responde con código 201 (Created) y un mensaje.
router.post('/', (req, res) =>
    res.status(201).json({ message: 'POST courses' })
);

// GET /customers/:id
// Ruta que recibe un parámetro de ruta (id) y lo devuelve en el mensaje.
// Sirve para ilustrar cómo se leen parámetros con req.params.
router.get('/:id', (req, res) =>
    res.json({ message: `GET course ${req.params.id}` })
);

// PUT /customers/:id
// Ruta de actualización que también muestra el uso de parámetros de ruta.
router.put('/:id', (req, res) =>
    res.json({ message: `PUT course ${req.params.id}` })
);

// DELETE /customers/:id
// Ruta para borrar un recurso identificado por id (simulado con un mensaje).
router.delete('/:id', (req, res) =>
    res.json({ message: `DELETE course ${req.params.id}` })
);

// Exporta el router como exportación por defecto del módulo.
// En el archivo principal podrás montarlo sobre un prefijo (por ejemplo /api/customers).
export default router;

/*
Cómo explicarlo en la sustentación
Muestra un CRUD básico (GET lista, POST, GET por id, PUT, DELETE) usando express.Router, lo que es el patrón estándar de rutas REST.

Usa parámetros de ruta (:id) y req.params.id para personalizar la respuesta, demostrando que entiendes cómo Express maneja rutas dinámicas.

Está escrito con sintaxis de módulos ES (import / export default), que también es un estilo moderno soportado por Express cuando se configura el proyecto para ello.
 */