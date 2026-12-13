-- DESTRUCTIVE FRESH-INSTALL SCRIPT.
-- This script drops and recreates the `shelter` application database.
-- NEVER execute it during tests and NEVER point it at `shelter_auth_test`.
-- The Java entry point DatabaseConnection.main() refuses to run unless the
-- explicit destructive flag is supplied and the target is exactly `shelter`.
DROP DATABASE IF EXISTS shelter;
CREATE DATABASE shelter
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE shelter;

CREATE TABLE personnel (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(191) NOT NULL UNIQUE,
    mot_de_passe_algo VARCHAR(32) NOT NULL DEFAULT 'PBKDF2WithHmacSHA256',
    mot_de_passe_iterations INT NOT NULL,
    mot_de_passe_salt VARBINARY(16) NOT NULL,
    mot_de_passe_hash VARBINARY(32) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE personnel_session (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    personnel_id INT NOT NULL,
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    revoked_at DATETIME NULL,
    last_used_at DATETIME NULL,
    CONSTRAINT uq_personnel_session_token UNIQUE (token_hash),
    CONSTRAINT fk_personnel_session_personnel
        FOREIGN KEY (personnel_id) REFERENCES personnel(id) ON DELETE CASCADE,
    INDEX idx_personnel_session_personnel (personnel_id),
    INDEX idx_personnel_session_expires (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE adoptant (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(100) NOT NULL,
    prenom VARCHAR(100) NOT NULL,
    email VARCHAR(191) NOT NULL UNIQUE,
    mot_de_passe VARCHAR(255) NOT NULL,
    telephone VARCHAR(30),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE animal (
    id INT AUTO_INCREMENT PRIMARY KEY,
    personnel_id INT NOT NULL,
    nom VARCHAR(100) NOT NULL,
    espece ENUM('CHAT', 'CHIEN', 'AUTRE') NOT NULL,
    race VARCHAR(100),
    sexe ENUM('MALE', 'FEMELLE') NOT NULL,
    age INT NOT NULL DEFAULT 0,
    poids DECIMAL(6,2) NOT NULL,
    description TEXT,
    photo_url VARCHAR(255),
    statut ENUM('DISPONIBLE', 'ADOPTE', 'EN_ATTENTE_ADOPTION', 'EN_SOIN') NOT NULL DEFAULT 'DISPONIBLE',
    date_arrivee DATE NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_animal_personnel
        FOREIGN KEY (personnel_id) REFERENCES personnel(id)
);

CREATE TABLE demande_adoption (
    id INT AUTO_INCREMENT PRIMARY KEY,
    animal_id INT NOT NULL,
    adoptant_id INT NOT NULL,
    date_demande DATE NOT NULL,
    statut ENUM('EN_ATTENTE', 'ACCEPTEE', 'REFUSEE') NOT NULL DEFAULT 'EN_ATTENTE',
    motif TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_demande_animal
        FOREIGN KEY (animal_id) REFERENCES animal(id) ON DELETE CASCADE,
    CONSTRAINT fk_demande_adoptant
        FOREIGN KEY (adoptant_id) REFERENCES adoptant(id) ON DELETE CASCADE
);

CREATE TABLE dossier_medical (
    id INT AUTO_INCREMENT PRIMARY KEY,
    animal_id INT NOT NULL,
    personnel_id INT NOT NULL,
    sterilise BOOLEAN NOT NULL DEFAULT FALSE,
    allergies TEXT,
    vaccins_recus TEXT,
    traitements_en_cours TEXT,
    description TEXT,
    photo_urls TEXT,
    document_urls TEXT,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_dossier_animal
        FOREIGN KEY (animal_id) REFERENCES animal(id) ON DELETE CASCADE,
    CONSTRAINT uq_dossier_medical_animal
        UNIQUE (animal_id),
    CONSTRAINT fk_dossier_personnel
        FOREIGN KEY (personnel_id) REFERENCES personnel(id)
);

CREATE TABLE don (
    id INT AUTO_INCREMENT PRIMARY KEY,
    personnel_id INT NOT NULL,
    type_don ENUM('ARGENT', 'NATURE') NOT NULL,
    valeur DECIMAL(10, 2),
    description TEXT,
    date_don DATE NOT NULL,
    nom_donateur VARCHAR(150),
    telephone_donateur VARCHAR(30),
    photo_url VARCHAR(255),
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_don_personnel
        FOREIGN KEY (personnel_id) REFERENCES personnel(id)
);


-- Personnel accounts are provisioned with hashed passwords only.
-- After the schema is installed, set SHELTER_DB_NAME explicitly and run the
-- CreatePersonnel utility (see backend README) from a console:
--   java -cp "backend/target/classes;<mysql-connector-jar>" \
--       tn.enicarthage.shelter.tools.CreatePersonnel
-- It prompts for the username, email and a password of at least 12 characters.
-- No plaintext personnel credentials are seeded here.
