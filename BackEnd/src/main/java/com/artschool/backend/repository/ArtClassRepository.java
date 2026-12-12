
package com.artschool.backend.repository;

import com.artschool.backend.model.ArtClass;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ArtClassRepository
        extends JpaRepository<ArtClass, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT c FROM ArtClass c WHERE c.id = :id")
    Optional<ArtClass> findByIdForUpdate(@Param("id") Long id);
}
