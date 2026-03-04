// src/config/postgres.js
const { Pool } = require("pg");

// Crea un pool de conexiones a PostgreSQL usando la cadena de conexión del entorno.
// El pool permite reutilizar conexiones y mejora el rendimiento de la API.
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,

    // Si la URL contiene "supabase", se habilita SSL sin verificar el certificado.
    // Esto es útil para conectarse a Supabase (que requiere SSL) sin configurar un CA.
    ssl: process.env.DATABASE_URL.includes("supabase")
        ? { rejectUnauthorized: false }
        : false,
});

console.log("(OK) PostgreSQL pool created with connection string");

// Maneja errores inesperados en conexiones del pool (por ejemplo, caídas de red).
// Si ocurre un error en un cliente idle, se loguea y se termina el proceso.
pool.on("error", (err) => {
    console.error("(AHH!) Unexpected PostgreSQL pool error", err);
    process.exit(1);
});

// Exporta el pool para que el resto de la aplicación pueda hacer consultas a PostgreSQL.
module.exports = pool;

/*
Qué puedes explicar en la sustentación
Uso de Pool: Estás usando pg.Pool para manejar un pool de conexiones en lugar de abrir/cerrar conexiones manualmente, lo que es una buena práctica en APIs concurrentes.

Compatibilidad con Supabase: Detectas si la DATABASE_URL contiene "supabase" y, en ese caso, activas ssl: { rejectUnauthorized: false }, un patrón típico cuando se conecta a Supabase o Postgres en la nube con certificados autogenerados.

Manejo de errores de pool: Te suscribes a pool.on("error") para capturar errores en clientes idle y cerrar el proceso, igual que muestra la documentación de node-postgres.

Pequeña mejora que puedes mencionar
En la sustentación puedes decir que, como mejora futura, se podrían configurar parámetros de pool (por ejemplo max, idleTimeoutMillis, connectionTimeoutMillis) para tunear rendimiento en cargas altas.
 */