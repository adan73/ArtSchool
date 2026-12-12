
package com.artschool.backend.repository;

import com.artschool.backend.model.StudentArtwork;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StudentArtworkRepository
        extends JpaRepository<StudentArtwork, Long> {

    List<StudentArtwork> findByExhibitionId(Long exhibitionId);

    boolean existsByStudentIdAndExhibitionId(
            Long studentId,
            Long exhibitionId
    );
}
