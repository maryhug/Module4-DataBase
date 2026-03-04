// app.js

// Carga variables de entorno desde el archivo .env (puerto, URIs, etc.).
require("dotenv").config();

const express = require("express");
const cors = require("cors");

// Función que inicializa la conexión con MongoDB (reutilizada en toda la app).
const connectMongo = require("./config/mongodb");

// Middleware global para manejo centralizado de errores.
const errorHandler = require("./middleware/errorHandler");

// Rutas de cada módulo/feature de la API (migración, productos, reportes).
const migrationRoutes = require("./routes/migration");
const productRoutes   = require("./routes/products");
const reportRoutes    = require("./routes/reports");

// Crea la instancia principal de la aplicación Express.
const app = express();

// Puerto en el que escuchará el servidor HTTP.
// Si no hay PORT en .env, usa 3000 por defecto.
const PORT = process.env.PORT || 3000;

// Habilita CORS para permitir llamadas desde otros orígenes (Postman, frontend, etc.).
app.use(cors());

// Middleware para parsear bodies JSON en las peticiones HTTP.
app.use(express.json());

// Endpoint de salud para verificar rápidamente si la API está viva.
app.get("/api/health", (_req, res) => {
    res.json({ ok: true, message: "MegaStore Global API is running" });
});

// Monta las rutas de migración bajo el prefijo /api/migration.
app.use("/api/migration", migrationRoutes);

// Monta las rutas de productos bajo el prefijo /api/products.
app.use("/api/products",  productRoutes);

// Monta las rutas de reportes bajo el prefijo /api/reports.
app.use("/api/reports",   reportRoutes);

// Middleware global de manejo de errores;
// debe ir al final para capturar errores de cualquier ruta.
app.use(errorHandler);

// Función que arranca la aplicación:
// 1) Conecta a MongoDB
// 2) Si la conexión es exitosa, levanta el servidor Express.
async function start() {
    try {
        await connectMongo();
        app.listen(PORT, () => {
            console.log(`(OK) Server running on http://localhost:${PORT}`);
        });
    } catch (err) {
        // Si falla la conexión a MongoDB, se loguea el error y se detiene el proceso.
        console.error("(AHH!) Failed to start server:", err);
        process.exit(1);
    }
}

// Llama a la función de arranque para iniciar la app.
start();

/*
Qué puedes explicar en la sustentación
Responsabilidad del archivo: Este archivo es el punto de entrada de la API, se encarga de configurar Express, montar middlewares, registrar rutas y arrancar el servidor HTTP.

Orden de los middlewares: Primero se configuran middlewares normales (CORS, express.json, rutas) y al final el errorHandler, porque Express solo reconoce un middleware de error si va después de todas las rutas.

Conexión a Mongo antes de escuchar: La función start() espera (await connectMongo()) a que MongoDB esté listo antes de hacer app.listen, asegurando que la API no arranque si la base de datos de logs no está disponible.

Diseño de rutas: Usas prefijos /api/migration, /api/products, /api/reports, lo cual sigue buenas prácticas de separar features en archivos de rutas distintos, manteniendo el app.js limpio y escalable.

Una mejora opcional que podrías mencionar como “future work” es agregar middlewares adicionales como helmet para seguridad y un límite de tamaño al JSON (express.json({ limit: '10kb' })).
 */