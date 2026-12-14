package tn.enicarthage.shelter.model;

public class Personnel {

    private int id;
    private String username;
    private String email;
    private String motDePasseAlgo;
    private int motDePasseIterations;
    private byte[] motDePasseSalt;
    private byte[] motDePasseHash;

    public Personnel() {
    }

    public int getId() {
        return id;
    }

    public void setId(int id) {
        this.id = id;
    }

    public String getUsername() {
        return username;
    }

    public void setUsername(String username) {
        this.username = username;
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        this.email = email;
    }

    public String getMotDePasseAlgo() {
        return motDePasseAlgo;
    }

    public void setMotDePasseAlgo(String motDePasseAlgo) {
        this.motDePasseAlgo = motDePasseAlgo;
    }

    public int getMotDePasseIterations() {
        return motDePasseIterations;
    }

    public void setMotDePasseIterations(int motDePasseIterations) {
        this.motDePasseIterations = motDePasseIterations;
    }

    public byte[] getMotDePasseSalt() {
        return motDePasseSalt;
    }

    public void setMotDePasseSalt(byte[] motDePasseSalt) {
        this.motDePasseSalt = motDePasseSalt;
    }

    public byte[] getMotDePasseHash() {
        return motDePasseHash;
    }

    public void setMotDePasseHash(byte[] motDePasseHash) {
        this.motDePasseHash = motDePasseHash;
    }
}
