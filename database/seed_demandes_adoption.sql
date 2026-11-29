SET NAMES utf8mb4;





USE shelter;


INSERT INTO adoptant (nom, prenom, email, mot_de_passe, telephone) VALUES
('Ben Salem', 'Amine', 'amine.bensalem@mail.tn', 'Adoptant123!', '98451230'),
('Dridi', 'Yasmine', 'yasmine.dridi@gmail.com', 'Adoptant123!', '24567891'),
('Chérif', 'Mehdi', 'mehdi.cherif@gnet.tn', 'Adoptant123!', '50123987'),
('Trabelsi', 'Sami', 'sami.trabelsi@topnet.tn', 'Adoptant123!', '21654987'),
('Mansour', 'Karim', 'karim.mansour@outlook.com', 'Adoptant123!', '97321654'),
('Jaziri', 'Salma', 'salma.jaziri@hexabyte.tn', 'Adoptant123!', '26789456'),
('Khemir', 'Nour', 'nour.khemir@gmail.com', 'Adoptant123!', '55874123'),
('Bouazizi', 'Inès', 'ines.bouazizi@yahoo.fr', 'Adoptant123!', '92345678')
ON DUPLICATE KEY UPDATE
    nom = VALUES(nom),
    prenom = VALUES(prenom),
    telephone = VALUES(telephone);





INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-14', 'EN_ATTENTE', 
'Nous vivons en maison avec jardin clôturé en périphérie de Tunis. Présence quotidienne à domicile, nous recherchons un chien joueur et sociable pour partager nos randonnées.'
FROM animal a, adoptant ad
WHERE a.nom = 'Oscar' AND ad.email = 'amine.bensalem@mail.tn'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);


INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-18', 'EN_ATTENTE', 
'Télétravail à temps plein dans un grand appartement lumineux. J''ai grandi avec des chats persans et je dispose de tout l''équipement nécessaire pour accueillir Sissi.'
FROM animal a, adoptant ad
WHERE a.nom = 'Sissi' AND ad.email = 'yasmine.dridi@gmail.com'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);


INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-22', 'EN_ATTENTE', 
'Notre famille avec deux enfants rêve d''adopter un chien affectueux. Nous disposons d''un jardin spacieux et d''une présence constante pour veiller sur lui.'
FROM animal a, adoptant ad
WHERE a.nom = 'Milo' AND ad.email = 'mehdi.cherif@gnet.tn'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);


INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-08', 'ACCEPTEE', 
'Famille sportive avec grande expérience des grands chiens. Maison individuelle avec terrain arboré et visites régulières chez notre vétérinaire habituel.'
FROM animal a, adoptant ad
WHERE a.nom = 'Milo' AND ad.email = 'sami.trabelsi@topnet.tn'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);


INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-10', 'ACCEPTEE', 
'Maison de plain-pied sécurisée avec cour intérieure close. Cadre paisible sans autre animal, idéal pour offrir une retraite sereine et beaucoup de câlins.'
FROM animal a, adoptant ad
WHERE a.nom = 'Nala' AND ad.email = 'karim.mansour@outlook.com'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);


INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-12', 'ACCEPTEE', 
'Couple vétérinaire et éducatrice canine passionnés d''animaux. Nous avons déjà un chien très sociable qui attend un compagnon de jeu dynamique.'
FROM animal a, adoptant ad
WHERE a.nom = 'Oscar' AND ad.email = 'salma.jaziri@hexabyte.tn'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);


INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-06', 'REFUSEE', 
'Appartement au 4ème étage sans protection aux fenêtres ni balcon sécurisé. Déplacements professionnels fréquents prévus dans les prochains mois.'
FROM animal a, adoptant ad
WHERE a.nom = 'Sissi' AND ad.email = 'nour.khemir@gmail.com'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);


INSERT INTO demande_adoption (animal_id, adoptant_id, date_demande, statut, motif)
SELECT a.id, ad.id, '2026-11-09', 'REFUSEE', 
'Studio étudiant en centre-ville avec interdiction formelle d''animaux stipulée dans le bail locatif actuel. Absence prolongée en journée.'
FROM animal a, adoptant ad
WHERE a.nom = 'Nala' AND ad.email = 'ines.bouazizi@yahoo.fr'
AND NOT EXISTS (
    SELECT 1 FROM demande_adoption d WHERE d.animal_id = a.id AND d.adoptant_id = ad.id
);
