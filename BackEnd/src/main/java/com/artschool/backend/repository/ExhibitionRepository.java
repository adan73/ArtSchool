
package com.artschool.backend.repository;

import com.artschool.backend.model.Exhibition;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ExhibitionRepository
        extends JpaRepository<Exhibition, Long> {

    boolean existsByYear(Integer year);
}
