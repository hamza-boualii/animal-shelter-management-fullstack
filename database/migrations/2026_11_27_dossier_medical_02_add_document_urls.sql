-- Ajoute la liste des documents médicaux (URLs séparées par des retours à la ligne)
-- aux dossiers médicaux existants, sans toucher aux photos déjà enregistrées.
ALTER TABLE dossier_medical
    ADD COLUMN document_urls TEXT NULL AFTER photo_urls;
