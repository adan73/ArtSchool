
package com.artschool.backend.model;

import jakarta.persistence.*;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "classes")
public class ArtClass {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String name;
    private String category;

    @Column(name = "age_group")
    private String ageGroup;

    @Column(columnDefinition = "text")
    private String description;

    private String teacher;

    @Column(name = "max_students", nullable = false)
    private Integer maxStudents = 20;

    @Column(name = "enrolled_students", nullable = false)
    private Integer enrolledStudents = 0;

    @OneToMany(
        mappedBy = "artClass",
        cascade = CascadeType.ALL,
        orphanRemoval = true
    )
    private List<ClassSchedule> schedules = new ArrayList<>();

    public ArtClass() {}

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getAgeGroup() {
        return ageGroup;
    }

    public void setAgeGroup(String ageGroup) {
        this.ageGroup = ageGroup;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getTeacher() {
        return teacher;
    }

    public void setTeacher(String teacher) {
        this.teacher = teacher;
    }

    public Integer getMaxStudents() {
        return maxStudents;
    }

    public void setMaxStudents(Integer maxStudents) {
        this.maxStudents = maxStudents;
    }

    public Integer getEnrolledStudents() {
        return enrolledStudents;
    }

    public void setEnrolledStudents(Integer enrolledStudents) {
        this.enrolledStudents = enrolledStudents;
    }

    public List<ClassSchedule> getSchedules() {
        return schedules;
    }
}
