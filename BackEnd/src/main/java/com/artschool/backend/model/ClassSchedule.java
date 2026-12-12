
package com.artschool.backend.model;

import jakarta.persistence.*;
import java.time.LocalTime;

@Entity
@Table(name = "class_schedules")
public class ClassSchedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "day_of_week")
    private String dayOfWeek;

    @Column(name = "start_time")
    private LocalTime startTime;

    @Column(name = "end_time")
    private LocalTime endTime;

@ManyToOne(fetch = FetchType.LAZY)
@JoinColumn(name = "class_id", nullable = false)
@com.fasterxml.jackson.annotation.JsonIgnore
private ArtClass artClass;

public ArtClass getArtClass() {
    return artClass;
}

public void setArtClass(ArtClass artClass) {
    this.artClass = artClass;
}

    public ClassSchedule() {}

    public Long getId() { return id; }

    public String getDayOfWeek() { return dayOfWeek; }
    public void setDayOfWeek(String dayOfWeek) {
        this.dayOfWeek = dayOfWeek;
    }

    public LocalTime getStartTime() { return startTime; }
    public void setStartTime(LocalTime startTime) {
        this.startTime = startTime;
    }

    public LocalTime getEndTime() { return endTime; }
    public void setEndTime(LocalTime endTime) {
        this.endTime = endTime;
    }
}
