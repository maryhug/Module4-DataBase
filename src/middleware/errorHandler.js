// src/middleware/errorHandler.js

// Middleware centralizado para manejar errores no controlados en la app Express.
// Debe declararse al final de todas las rutas para capturar los errores propagados con next(err).
function errorHandler(err, _req, res, _next) {
    // Log del error completo en consola para diagnóstico del desarrollador.
    console.error("(AHH!) Unhandled error:", err);

    // Usa un statusCode custom si el error lo trae (por ejemplo err.statusCode = 400),
    // de lo contrario responde con 500 (Internal Server Error).
    const status = err.statusCode || 500;

    // Respuesta JSON uniforme para el cliente (frontend, Postman, etc.).
    res.status(status).json({
        ok: false,
        // Mensaje de error legible; si no hay mensaje, usa uno genérico.
        error: err.message || "Internal Server Error",
    });
}

module.exports = errorHandler;

/*
Qué puedes decir en la sustentación
Es un middleware de error válido porque respeta la firma (err, req, res, next), que es lo que Express exige para reconocerlo como manejador de errores.

Centralizas el manejo de errores en un solo punto: cualquier throw o next(err) en rutas/servicios termina aquí, lo que aseguran respuestas consistentes en formato JSON.

Permites errores con err.statusCode para enviar códigos HTTP específicos (400, 404, 409, etc.), siguiendo el patrón mostrado en ejemplos de error handling avanzado en Express.

Como mejora futura podrías extender el JSON con un campo code interno o un stack solo en entorno de desarrollo (por ejemplo controlado por NODE_ENV) para no exponer demasiada información en producción.
 */