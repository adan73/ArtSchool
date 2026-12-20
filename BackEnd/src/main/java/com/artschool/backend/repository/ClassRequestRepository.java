
package com.artschool.backend.repository;

import com.artschool.backend.model.ClassRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ClassRequestRepository
        extends JpaRepository<ClassRequest, Long> {

    List<ClassRequest> findByHostArchivedAtIsNullOrderByCreatedAtDesc();

    List<ClassRequest> findByClassIdAndHostArchivedAtIsNullOrderByCreatedAtDesc(
        Long classId
    );
}
