package tn.enicarthage.shelter;

import java.lang.reflect.Field;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

import com.google.gson.Gson;
import com.google.gson.GsonBuilder;
import com.google.gson.JsonPrimitive;
import com.google.gson.JsonSerializer;

import tn.enicarthage.shelter.dto.AnimalResponse;
import tn.enicarthage.shelter.dto.DossierMedicalPublicResponse;
import tn.enicarthage.shelter.dto.DossierMedicalResponse;
import tn.enicarthage.shelter.model.Animal;
import tn.enicarthage.shelter.model.DossierMedical;
import tn.enicarthage.shelter.model.Espece;
import tn.enicarthage.shelter.model.Sexe;
import tn.enicarthage.shelter.model.StatutAnimal;

public class DossierMedicalSyncTest {

    private final Gson gson = new GsonBuilder()
            .registerTypeAdapter(LocalDate.class,
                    (JsonSerializer<LocalDate>) (src, type, ctx) -> new JsonPrimitive(src.toString()))
            .create();

    @Test
    public void testDossierMedicalPublicResponseNeContientPasDeChampsConfidentiels() {
        // Vérifie qu'aucun champ sensible / interne (description, documentUrls, photoUrls, personnelId)
        // n'existe dans la classe DossierMedicalPublicResponse
        List<String> fieldNames = Arrays.stream(DossierMedicalPublicResponse.class.getDeclaredFields())
                .map(Field::getName)
                .toList();

        assertTrue(fieldNames.contains("id"));
        assertTrue(fieldNames.contains("animalId"));
        assertTrue(fieldNames.contains("sterilise"));
        assertTrue(fieldNames.contains("allergies"));
        assertTrue(fieldNames.contains("vaccinsRecus"));
        assertTrue(fieldNames.contains("traitementsEnCours"));

        assertFalse(fieldNames.contains("description"), "La description / observation clinique ne doit pas être dans le DTO public");
        assertFalse(fieldNames.contains("documentUrls"), "Les documents médicaux ne doivent pas être dans le DTO public");
        assertFalse(fieldNames.contains("photoUrls"), "Les photos médicales ne doivent pas être dans le DTO public");
        assertFalse(fieldNames.contains("personnelId"), "L'identifiant du personnel ne doit pas être dans le DTO public");
    }

    @Test
    public void testConversionPublicResponseDepuisDossierMedical() {
        DossierMedical dossier = new DossierMedical();
        dossier.setId(10);
        dossier.setAnimalId(5);
        dossier.setPersonnelId(2);
        dossier.setSterilise(true);
        dossier.setAllergies("Pollen");
        dossier.setVaccinsRecus("Rage, Typhus");
        dossier.setTraitementsEnCours("Antibiotiques matin");
        dossier.setDescription("Observation strictement interne et confidentielle");
        dossier.setPhotoUrls("/uploads/medical/radio1.jpg");
        dossier.setDocumentUrls("/uploads/documents/analyse_sang.pdf");

        DossierMedicalPublicResponse publicDto = DossierMedicalPublicResponse.from(dossier);

        assertNotNull(publicDto);
        assertEquals(10, publicDto.getId());
        assertEquals(5, publicDto.getAnimalId());
        assertEquals(Boolean.TRUE, publicDto.getSterilise());
        assertEquals("Pollen", publicDto.getAllergies());
        assertEquals("Rage, Typhus", publicDto.getVaccinsRecus());
        assertEquals("Antibiotiques matin", publicDto.getTraitementsEnCours());

        String json = gson.toJson(publicDto);
        assertFalse(json.contains("confidentielle"), "Le JSON public ne doit pas contenir les observations");
        assertFalse(json.contains("analyse_sang.pdf"), "Le JSON public ne doit pas contenir les documents");
        assertFalse(json.contains("radio1.jpg"), "Le JSON public ne doit pas contenir les photos médicales");
    }

    @Test
    public void testAnimalResponseSynchroniseAvecDossierMedical() {
        Animal animal = new Animal();
        animal.setId(1);
        animal.setPersonnelId(1);
        animal.setNom("Nala");
        animal.setEspece(Espece.CHAT);
        animal.setRace("Européen");
        animal.setSexe(Sexe.FEMELLE);
        animal.setAge(2);
        animal.setPoids(new BigDecimal("4.20"));
        animal.setStatut(StatutAnimal.DISPONIBLE);
        animal.setDateArrivee(LocalDate.now());

        AnimalResponse animalResponse = AnimalResponse.from(animal);
        assertNull(animalResponse.getDossierMedical());
        assertNull(animalResponse.getSterilise());

        // Attachement du dossier médical (source unique de vérité)
        DossierMedical dossier = new DossierMedical();
        dossier.setId(101);
        dossier.setAnimalId(1);
        dossier.setSterilise(false);
        dossier.setAllergies("Aucune");
        dossier.setVaccinsRecus("À jour");
        dossier.setTraitementsEnCours("Aucun");
        dossier.setDescription("Confidentiel");

        animalResponse.setDossierMedical(DossierMedicalPublicResponse.from(dossier));

        assertNotNull(animalResponse.getDossierMedical());
        assertEquals(Boolean.FALSE, animalResponse.getSterilise());
        assertEquals("Aucune", animalResponse.getAllergies());
        assertEquals("À jour", animalResponse.getVaccinsRecus());
        assertEquals("Aucun", animalResponse.getTraitementsEnCours());

        // Test sérialisation sans fuite
        String json = gson.toJson(animalResponse);
        assertFalse(json.contains("Confidentiel"));
        assertTrue(json.contains("\"sterilise\":false"));
    }

    @Test
    public void testDistinctionValeurSterilisationInconnue() {
        DossierMedical dossierInconnu = new DossierMedical();
        dossierInconnu.setId(20);
        dossierInconnu.setAnimalId(8);
        dossierInconnu.setSterilise(null); // Information non renseignée / inconnue

        DossierMedicalPublicResponse publicDto = DossierMedicalPublicResponse.from(dossierInconnu);
        assertNull(publicDto.getSterilise(), "Une stérilisation inconnue doit rester null et ne pas être inventée comme false ou true");

        DossierMedicalResponse fullDto = DossierMedicalResponse.from(dossierInconnu);
        assertNull(fullDto.getSterilise(), "Une stérilisation inconnue doit rester null");
    }
}
