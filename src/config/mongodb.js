// src/config/mongodb.js
const mongoose = require("mongoose");

async function connectMongo() {
    // URI del servidor de MongoDB (host, puerto, usuario, password, etc.),
    // leída desde las variables de entorno (.env).
    const uri = process.env.MONGODB_URI;

    // Nombre de la base de datos donde se guardarán los documentos (logs, métricas, etc.).
    // Si no se define MONGODB_DB en .env, usa "perfomanceTest" por defecto.
    const dbName = process.env.MONGODB_DB || "perfomanceTest";

    // Establece la conexión con MongoDB usando Mongoose.
    // Se pasa la URI y, como opción, el dbName para elegir la base de datos.
    await mongoose.connect(uri, { dbName });

    // Mensaje de confirmación en consola cuando la conexión es exitosa.
    console.log(`(OK) MongoDB connected → ${dbName}`);
}

// Exporta la función de conexión como export principal del módulo.
module.exports = connectMongo;

// Export adicional con nombre, por si se requiere usando destructuring.
exports.connectMongo = connectMongo;

/*
Qué decir en la sustentación
Patrón de conexión: Usas una función async connectMongo() que se llama al iniciar la app para abrir una sola conexión reutilizable con Mongoose, lo cual es una práctica recomendada para APIs Node.

Uso de dbName como opción: Pasas { dbName } en las options de mongoose.connect(uri, { dbName }), que es una forma válida y clara de seleccionar la base de datos cuando la URI no la incluye.

Configuración via entorno: La URI y el nombre de la base vienen de variables de entorno (MONGODB_URI, MONGODB_DB), manteniendo las credenciales fuera del código.

Exportación doble (detalle técnico): Tienes tanto module.exports = connectMongo como exports.connectMongo = connectMongo. Esto permite importar como const connectMongo = require('./config/mongodb') o como const { connectMongo } = require('./config/mongodb'). Es válido, pero podrías mencionar que normalmente se elige una forma para mantener el estilo consistente.

Si quieres, en una siguiente iteración podemos mejorar la conexión agregando opciones de robustez (timeouts, serverSelectionTimeoutMS, etc.) para que suene más “productivo” en tu sustentación.
 */