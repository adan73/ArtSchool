
package com.artschool.backend.controller;

import com.artschool.backend.HostAccess;

import com.artschool.backend.model.ArtClass;
import com.artschool.backend.model.ClassSchedule;
import com.artschool.backend.repository.ArtClassRepository;
import jakarta.transaction.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalTime;
import java.util.List;
import java.util.Set;

@CrossOrigin(origins = {HostAccess.LOCAL, HostAccess.PRODUCTION}, allowCredentials = "true")
@RestController
@RequestMapping("/api/classes")
public class ArtClassController {

    private final ArtClassRepository repository;

    private static final Set<String> DAYS = Set.of(
        "Monday", "Tuesday", "Wednesday", "Thursday",
        "Friday", "Saturday", "Sunday"
    );

    private static final Set<String> CATEGORIES = Set.of(
        "kids", "teens", "adults", "college"
    );

    public ArtClassController(ArtClassRepository repository) {
        this.repository = repository;
    }

    public record ScheduleInput(
        String dayOfWeek,
        LocalTime startTime,
        LocalTime endTime
    ) {}

   public record ClassInput(
    String name,
    String category,
    String gradeGroup,
    String description,
    String teacher,
    Integer maxStudents,
    List<ScheduleInput> schedules
) {}

    @GetMapping
    public List<ArtClass> getAllClasses() {
        return repository.findAll();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public ArtClass create(@RequestBody ClassInput input) {
        ArtClass artClass = new ArtClass();
        apply(artClass, input);
        return repository.save(artClass);
    }

    @PutMapping("/{id}")
    @Transactional
    public ArtClass update(
        @PathVariable Long id,
        @RequestBody ClassInput input
    ) {
        ArtClass artClass = repository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Class not found"
            ));

        apply(artClass, input);
        return repository.save(artClass);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void delete(@PathVariable Long id) {
        ArtClass artClass = repository.findById(id)
            .orElseThrow(() -> new ResponseStatusException(
                HttpStatus.NOT_FOUND, "Class not found"
            ));

        repository.delete(artClass);
    }

    private void apply(ArtClass artClass, ClassInput input) {

        if (
            input == null ||
            input.name() == null ||
            input.name().isBlank() ||
            !CATEGORIES.contains(input.category())
        ) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Name and valid category are required"
            );
        }

        List<ScheduleInput> schedules =
            input.schedules() == null
                ? List.of()
                : input.schedules();

        for (ScheduleInput schedule : schedules) {
            if (
                schedule == null ||
                !DAYS.contains(schedule.dayOfWeek()) ||
                schedule.startTime() == null ||
                schedule.endTime() == null ||
                !schedule.startTime().isBefore(schedule.endTime())
            ) {
                throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid schedule"
                );
            }
        }

        artClass.setName(input.name().trim());
        artClass.setCategory(input.category());
        if (input.gradeGroup() != null) {
            artClass.setGradeGroup(input.gradeGroup().trim());
        }
        artClass.setDescription(input.description());
        artClass.setTeacher(input.teacher());
if (input.maxStudents() != null) {
    if (input.maxStudents() < 0) {
        throw new ResponseStatusException(
            HttpStatus.BAD_REQUEST,
            "Maximum students cannot be negative"
        );
    }

    artClass.setMaxStudents(input.maxStudents());
}
        List<ClassSchedule> existing = artClass.getSchedules();

        for (int i = 0; i < schedules.size(); i++) {
            ScheduleInput source = schedules.get(i);
            ClassSchedule target;

            if (i < existing.size()) {
                target = existing.get(i);
            } else {
                target = new ClassSchedule();
                existing.add(target);
            }

target.setArtClass(artClass);
target.setDayOfWeek(source.dayOfWeek());
target.setStartTime(source.startTime());
target.setEndTime(source.endTime());

        }

        while (existing.size() > schedules.size()) {
            existing.remove(existing.size() - 1);
        }
    }
}
