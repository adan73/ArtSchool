package com.artschool.backend.model;

import jakarta.persistence.*;
import java.time.OffsetDateTime;

@Entity
@org.hibernate.annotations.DynamicUpdate
@Table(name = "users")
public class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true, length = 50)
    private String username;
    @Column(nullable = false, unique = true, length = 255)
    private String email;
    @Column(name = "password_hash", nullable = false)
    private String passwordHash;
    @Column(name = "first_name", length = 100)
    private String firstName;
    @Column(name = "last_name", length = 100)
    private String lastName;
    @Column(name = "is_host", nullable = false)
    private boolean host = false;
    @Column(name = "created_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime createdAt;
    @Column(name = "updated_at", nullable = false, insertable = false, updatable = false)
    private OffsetDateTime updatedAt;
    @Column(columnDefinition = "text")
    private String avatar;
    private Boolean emailVerified;
    @Column(name="is_owner")
    private Boolean owner;
    private Boolean suspended;
    public boolean isOwner() { return Boolean.TRUE.equals(owner); }
    public boolean isSuspended() { return Boolean.TRUE.equals(suspended); }
    private String resetDigest;
    private Long resetUntil;
    private String verifyDigest;
    private Long verifyUntil;
    public boolean isEmailVerified() { return Boolean.TRUE.equals(emailVerified); }
    public void clearVerification() {
        emailVerified = false;
        resetDigest = verifyDigest = null;
        resetUntil = verifyUntil = null;
    }
    public String getAvatar() { return avatar; }
    public void setAvatar(String avatar) { this.avatar = avatar; }

    public Long getId() { return id; }
    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }
    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }
    public boolean isHost() { return host && !isSuspended(); }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}