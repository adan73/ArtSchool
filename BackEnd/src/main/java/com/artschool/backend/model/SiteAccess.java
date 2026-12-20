package com.artschool.backend.model;

import jakarta.persistence.*;

@Entity
@Table(name = "site_access")
public class SiteAccess {
    @Id
    private Long id = 1L;

    @Column(nullable = false)
    private boolean maintenance = true;

    protected SiteAccess() {}
    public SiteAccess(boolean maintenance) { this.maintenance = maintenance; }
    public boolean isMaintenance() { return maintenance; }
}