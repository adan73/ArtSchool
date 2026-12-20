
package com.artschool.backend.repository;

import com.artschool.backend.model.Exhibition;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExhibitionRepository
        extends JpaRepository<Exhibition, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select e from Exhibition e where e.id = ?1")
    java.util.Optional<Exhibition> lockBook(Long id);

    boolean existsByYear(Integer year);
}
