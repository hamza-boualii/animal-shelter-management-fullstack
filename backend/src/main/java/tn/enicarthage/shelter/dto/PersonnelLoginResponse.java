package tn.enicarthage.shelter.dto;

public class PersonnelLoginResponse {

    private int id;
    private String role;
    private String nom;
    private String email;
    private String telephone;
    private String token;
    private String expiresAt;

    public PersonnelLoginResponse() {
    }

    public PersonnelLoginResponse(int id, String role, String nom, String email,
            String telephone, String token, String expiresAt) {
        this.id = id;
        this.role = role;
        this.nom = nom;
        this.email = email;
        this.telephone = telephone;
        this.token = token;
        this.expiresAt = expiresAt;
    }

    public int getId() {
        return id;
    }

    public void setId(int id) {
        this.id = id;
    }

    public String getRole() {
        return role;
    }

    public void setRole(String role) {
        this.role = role;
    }

    public String getNom() {
        return nom;
    }

    public void setNom(String nom) {
        this.nom = nom;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getTelephone() {
        return telephone;
    }

    public void setTelephone(String telephone) {
        this.telephone = telephone;
    }

    public String getToken() {
        return token;
    }

    public void setToken(String token) {
        this.token = token;
    }

    public String getExpiresAt() {
        return expiresAt;
    }

    public void setExpiresAt(String expiresAt) {
        this.expiresAt = expiresAt;
    }
}
