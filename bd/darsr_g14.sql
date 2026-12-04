-- Base de datos TecnoNorte – Grupo 14 (migrada a AWS)
-- Cambios respecto de darsr_tienda.sql original:
--  * Base renombrada a darsr_g14 (pauta: darsr_gN).
--  * Se elimina CREATE USER / GRANT ALL ON *.* (F-05). El usuario de aplicación
--    se crea en el servidor con privilegios mínimos (ver infra/setup-db.sh).
--  * Columnas de datos personales ampliadas para almacenar valores cifrados (F-11).
--  * Se eliminan los clientes y pedidos de ejemplo con datos personales (F-13).

CREATE DATABASE IF NOT EXISTS darsr_g14 CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE darsr_g14;

CREATE TABLE IF NOT EXISTS productos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  descripcion VARCHAR(255),
  precio INT NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  CONSTRAINT chk_stock CHECK (stock >= 0)
);

CREATE TABLE IF NOT EXISTS clientes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(100) NOT NULL,
  rut VARCHAR(255) NOT NULL,        -- cifrado (AES-256-GCM) en la aplicación
  email VARCHAR(100) NOT NULL,
  telefono VARCHAR(255),            -- cifrado
  direccion VARCHAR(255),           -- cifrado
  creado TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pedidos (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT NOT NULL,
  fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  total INT NOT NULL,
  estado VARCHAR(20) DEFAULT 'pendiente',
  FOREIGN KEY (cliente_id) REFERENCES clientes(id)
);

CREATE TABLE IF NOT EXISTS detalle_pedido (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pedido_id INT NOT NULL,
  producto_id INT NOT NULL,
  cantidad INT NOT NULL,
  precio INT NOT NULL,
  FOREIGN KEY (pedido_id) REFERENCES pedidos(id),
  FOREIGN KEY (producto_id) REFERENCES productos(id)
);

INSERT INTO productos (nombre, descripcion, precio, stock) VALUES
('Router WiFi 6', 'Router doble banda AX3000', 69990, 15),
('Switch 8 puertos', 'Switch gigabit no administrable', 24990, 30),
('Cable UTP Cat6 30 m', 'Cable de red certificado', 12990, 50),
('Notebook 14 pulgadas', 'Intel Core i5, 16 GB RAM, SSD 512 GB', 549990, 8),
('Mouse inalambrico', 'Mouse optico 2.4 GHz', 9990, 60),
('Disco SSD 1 TB', 'SSD NVMe M.2', 59990, 20),
('Camara IP', 'Camara de seguridad Full HD WiFi', 34990, 12),
('UPS 1000 VA', 'Respaldo de energia interactivo', 89990, 6);
