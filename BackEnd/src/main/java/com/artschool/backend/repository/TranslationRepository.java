package com.artschool.backend.repository;

import com.artschool.backend.model.ArabicTranslation;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TranslationRepository extends JpaRepository<ArabicTranslation, String> {}