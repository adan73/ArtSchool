package com.artschool.backend.controller;

import com.artschool.backend.service.PhotoStore;

import com.artschool.backend.HostAccess;

import com.artschool.backend.model.Events;
import com.artschool.backend.model.EventsImage;
import com.artschool.backend.repository.EventsRepository;

import jakarta.transaction.Transactional;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.*;

@RestController
@RequestMapping("/api/events")
@CrossOrigin(origins = {HostAccess.LOCAL, HostAccess.PRODUCTION}, allowCredentials = "true")
public class EventsController {

    private final EventsRepository eventsRepository;

    private final PhotoStore photos;

    public EventsController(EventsRepository eventsRepository, PhotoStore photos) {
        this.photos = photos;
        this.eventsRepository = eventsRepository;
    }

    @GetMapping
    public List<Events> getAllEvents() {
        return eventsRepository.findAll();
    }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public Events createEvent(
        @RequestParam String title,
        @RequestParam String details,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate eventDate,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.TIME)
        LocalTime startTime,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.TIME)
        LocalTime endTime,
        @RequestParam(
            value = "images",
            required = false
        ) List<MultipartFile> images
    ) {
        validate(
            title, details, eventDate, startTime, endTime
        );

        Events event = new Events();
        event.setTitle(title.trim());
        event.setDetails(details.trim());
        event.setEventDate(eventDate);
        event.setStartTime(startTime);
        event.setEndTime(endTime);

        addUploadedImages(event, images);

        return eventsRepository.save(event);
    }

    @PutMapping(
        value = "/{id}",
        consumes = MediaType.MULTIPART_FORM_DATA_VALUE
    )
    @Transactional
    public Events updateEvent(
        @PathVariable Long id,
        @RequestParam String title,
        @RequestParam String details,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate eventDate,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.TIME)
        LocalTime startTime,
        @RequestParam
        @DateTimeFormat(iso = DateTimeFormat.ISO.TIME)
        LocalTime endTime,
        @RequestParam(
            value = "existingImages",
            required = false
        ) List<String> existingImages,
        @RequestParam(
            value = "images",
            required = false
        ) List<MultipartFile> images
    ) {
        Events event = eventsRepository.findById(id)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Event not found"
                )
            );

        validate(
            title, details, eventDate, startTime, endTime
        );

        event.setTitle(title.trim());
        event.setDetails(details.trim());
        event.setEventDate(eventDate);
        event.setStartTime(startTime);
        event.setEndTime(endTime);

        Set<String> retained = new HashSet<>(
            existingImages == null
                ? List.of()
                : existingImages
        );

        for (EventsImage image :
                new ArrayList<>(event.getImages())) {
            if (!retained.contains(image.getImageUrl())) {
                event.removeImage(image);
            }
        }

        int order = 0;

        if (existingImages != null) {
            for (String url : existingImages) {
                for (EventsImage image : event.getImages()) {
                    if (image.getImageUrl().equals(url)) {
                        image.setImageOrder(order++);
                        break;
                    }
                }
            }
        }

        addUploadedImages(event, images, order);

        return eventsRepository.save(event);
    }

    @DeleteMapping("/{id}")
    @Transactional
    public ResponseEntity<Void> deleteEvent(
        @PathVariable Long id
    ) {
        Events event = eventsRepository.findById(id)
            .orElseThrow(() ->
                new ResponseStatusException(
                    HttpStatus.NOT_FOUND,
                    "Event not found"
                )
            );

        eventsRepository.delete(event);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/images/{filename:.+}")
    public ResponseEntity<byte[]> getImage(@PathVariable String filename) {
        return photos.read("events", filename);
    }

    private void validate(
        String title,
        String details,
        LocalDate eventDate,
        LocalTime startTime,
        LocalTime endTime
    ) {
        if (title == null || title.isBlank() ||
            details == null || details.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Title and details are required"
            );
        }

        if (title.length() > 255) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Title is too long"
            );
        }

        if (eventDate == null ||
            startTime == null ||
            endTime == null) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Event date and times are required"
            );
        }

        if (!endTime.isAfter(startTime)) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "End time must be after start time"
            );
        }
    }

    private void addUploadedImages(
        Events event,
        List<MultipartFile> files
    ) {
        addUploadedImages(
            event,
            files,
            event.getImages().size()
        );
    }

    private void addUploadedImages(
        Events event,
        List<MultipartFile> files,
        int startingOrder
    ) {
        if (files == null) return;

        int order = startingOrder;

        for (MultipartFile file : files) {
            if (file == null || file.isEmpty()) {
                continue;
            }

            EventsImage image = new EventsImage();
            image.setImageUrl(photos.save("events", file));
            image.setImageOrder(order++);
            event.addImage(image);
        }
    }
}
