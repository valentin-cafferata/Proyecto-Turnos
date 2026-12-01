CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS classes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  instructor VARCHAR(100) NOT NULL,
  schedule VARCHAR(100) NOT NULL,
  max_capacity INT NOT NULL DEFAULT 10,
  active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS reservations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  class_id INT NOT NULL,
  user_id INT NOT NULL,
  client_name VARCHAR(100) NOT NULL,
  date DATE NOT NULL,
  status ENUM('confirmed', 'cancelled') NOT NULL DEFAULT 'confirmed',
  FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Datos iniciales de prueba (INSERT IGNORE evita duplicados si volvés a correr el script)
-- No se cargan reservas: ahora cada reserva necesita un user_id.
INSERT IGNORE INTO classes (id, name, instructor, schedule, max_capacity, active) VALUES
  (1, 'Peluqueria', 'gaby', 'Lunes 18:00', 4, TRUE),
  (2, 'Yoga', 'maria', 'Martes 19:00', 6, TRUE),
  (3, 'Spinning', 'juan', 'Miércoles 20:00', 8, FALSE);
