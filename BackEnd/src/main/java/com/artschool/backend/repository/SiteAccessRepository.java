package com.artschool.backend.repository;

import com.artschool.backend.model.SiteAccess;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SiteAccessRepository extends JpaRepository<SiteAccess, Long> {
    default boolean closed() {
        return findById(1L).map(SiteAccess::isMaintenance).orElse(true);
    }
}