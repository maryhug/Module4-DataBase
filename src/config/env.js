// src/config/env.js

// Carga las variables de entorno definidas en el archivo .env.
// Esto permite configurar la app sin cambiar el código fuente.
require('dotenv').config();

module.exports = {
    // Puerto en el que se levanta el servidor HTTP.
    // Si no se define PORT en .env, usa 3000 por defecto.
    PORT: process.env.PORT || 3000,

    // URL de conexión a la base de datos relacional (PostgreSQL).
    // Se espera algo como: postgres://user:pass@host:port/dbname
    DATABASE_URL: process.env.DATABASE_URL,

    // URI base para conectarse al servidor de MongoDB.
    // Si no se define en .env, por defecto usa un Mongo local.
    MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017',

    // Nombre de la base de datos de MongoDB usada para logs / pruebas de desempeño.
    MONGODB_DB: process.env.MONGODB_DB || 'perfomanceTest',

    // Ruta del archivo CSV que se usará como fuente de datos para la migración.
    // Se puede sobrescribir con SIMULACRO_CSV_PATH en el .env.
    CSV_PATH: process.env.SIMULACRO_CSV_PATH || './data/AM-prueba-desempeno-data_m4.csv',
};

/*
Qué puedes explicar en la sustentación
Centralización de configuración: Tienes un archivo único que expone un objeto config con todas las variables importantes (puerto, URLs de BD, ruta del CSV), evitando usar process.env regado por toda la app, lo que mejora mantenibilidad.

Uso de dotenv: Explicas que require('dotenv').config() carga automáticamente las variables del archivo .env al entorno de Node, permitiendo manejar credenciales sin subirlas al repositorio.

Valores por defecto: Algunas variables tienen defaults seguros (PORT, MONGODB_URI, MONGODB_DB, CSV_PATH), lo que permite ejecutar el proyecto en local sin necesidad de un .env muy complejo.

Mejora opcional para impresionar
Podrías mencionar como mejora futura la validación de variables de entorno (por ejemplo con Joi o Zod) para asegurar que DATABASE_URL y otras críticas siempre existen, y lanzar un error claro al iniciar si falta alguna.
 */