-- Cada academia administra sus propios cursos y planes desde la aplicación.

-- La categoría deja de ser una lista fija: basta con que no esté vacía.
ALTER TABLE cursos DROP CONSTRAINT cursos_categoria_check;
ALTER TABLE cursos ADD CONSTRAINT cursos_categoria_check CHECK (char_length(btrim(categoria)) > 0);

ALTER TABLE cursos ADD CONSTRAINT cursos_instructor_check CHECK (char_length(btrim(instructor)) > 0);
ALTER TABLE planes ADD CONSTRAINT planes_nombre_check CHECK (char_length(btrim(nombre)) > 0);

-- Cambiar el nombre de un plan lo actualiza en sus cursos y estudiantes.
-- Borrar un plan o un curso en uso sigue prohibido.
ALTER TABLE cursos DROP CONSTRAINT cursos_plan_fkey;
ALTER TABLE cursos ADD CONSTRAINT cursos_plan_fkey
  FOREIGN KEY (plan) REFERENCES planes (nombre) ON UPDATE CASCADE ON DELETE RESTRICT;

ALTER TABLE estudiantes DROP CONSTRAINT estudiantes_plan_fkey;
ALTER TABLE estudiantes ADD CONSTRAINT estudiantes_plan_fkey
  FOREIGN KEY (plan) REFERENCES planes (nombre) ON UPDATE CASCADE ON DELETE RESTRICT;

-- Nombres de plan únicos sin distinguir mayúsculas
CREATE UNIQUE INDEX planes_nombre_unico ON planes (lower(nombre));
