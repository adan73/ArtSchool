package com.artschool.backend.controller;

import com.artschool.backend.model.HomeSettings;
import com.artschool.backend.model.HomeImage;
import com.artschool.backend.repository.UserRepository;
import jakarta.persistence.EntityManager;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.ObjectMapper;
import java.util.*;

@RestController
@RequestMapping("/api/home")
public class HomeController {
    private final EntityManager db;
    private final UserRepository users;
    private final ObjectMapper mapper;
    private static final String IMAGES = "/api/home/images/";
    private static final Set<String> LINKS = Set.of("/", "/classes", "/students", "/artists",
            "/news", "/events", "/shop", "/signup", "/login");

    public HomeController(EntityManager db, UserRepository users, ObjectMapper mapper) {
        this.db = db;
        this.users = users;
        this.mapper = mapper;
    }

    public record Slide(String image, String title, String description, String buttonText, String link) {}
    public record Settings(List<Slide> slides, String heading, String description, String explore,
            String signup, String announcement, List<String> hidden, List<Long> artists,
            List<Long> products, Long painting, Long news, Long event, String classImage) {}

    @GetMapping
    public ResponseEntity<Settings> get() {
        HomeSettings row = db.find(HomeSettings.class, 1L);
        return row == null ? ResponseEntity.noContent().build()
                : ResponseEntity.ok(mapper.readValue(row.getContent(), Settings.class));
    }

    @GetMapping("/images/{id}")
    public ResponseEntity<byte[]> image(@PathVariable UUID id) {
        HomeImage image = db.find(HomeImage.class, id);
        if (image == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(image.getMime()))
                .header("X-Content-Type-Options", "nosniff").body(image.getData());
    }

    private static void check(boolean valid) {
        if (!valid) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    private static boolean filled(String value) {
        return value != null && !value.isBlank();
    }

    private String store(String image) {
        check(filled(image));
        if (Set.of("workshop", "gallery", "news").contains(image)) return image;
        if (image.startsWith(IMAGES)) {
            check(image.substring(IMAGES.length()).matches("[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}"));
            check(db.find(HomeImage.class, UUID.fromString(image.substring(IMAGES.length()))) != null);
            return image;
        }
        check(image.startsWith("data:image/jpeg;base64,") || image.startsWith("data:image/png;base64,"));
        check(image.length() < 7100000);
        byte[] data;
        try {
            data = Base64.getDecoder().decode(image.substring(image.indexOf(',') + 1));
        } catch (IllegalArgumentException invalid) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        boolean png = image.startsWith("data:image/png");
        check(data.length <= 5242880 && data.length > 8 && (png
                ? java.nio.ByteBuffer.wrap(data).getLong() == 0x89504E470D0A1A0AL
                : data[0] == -1 && data[1] == -40 && data[2] == -1));
        HomeImage saved = new HomeImage(png ? "image/png" : "image/jpeg", data);
        db.persist(saved);
        return IMAGES + saved.getId();
    }

    @PutMapping
    @Transactional
    public Settings save(@SessionAttribute(value = "userId", required = false) Long id,
                         @RequestBody Settings input) {
        if (id == null || !users.findById(id).map(user -> user.isHost()).orElse(false))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        check(input.slides() != null && input.slides().size() <= 10 && input.products() != null
                && input.products().size() <= 4 && input.artists() != null && input.hidden() != null
                && filled(input.heading()) && filled(input.description()) && filled(input.explore())
                && filled(input.signup()) && input.announcement() != null);
        List<Slide> slides = new ArrayList<>();
        for (Slide s : input.slides()) {
            check(s != null && filled(s.title()) && filled(s.buttonText()) && s.description() != null
                    && s.link() != null && LINKS.contains(s.link()));
            slides.add(new Slide(store(s.image()), s.title(), s.description(), s.buttonText(), s.link()));
        }
        String classImage = filled(input.classImage()) ? store(input.classImage()) : null;
        Settings result = new Settings(slides, input.heading(), input.description(), input.explore(),
                input.signup(), input.announcement(), input.hidden(), input.artists(), input.products(),
                classImage == null ? input.painting() : null, input.news(), input.event(), classImage);
        HomeSettings row = new HomeSettings();
        row.setContent(mapper.writeValueAsString(result));
        db.merge(row);
        Set<String> used = new HashSet<>();
        if (classImage != null) used.add(classImage);
        for (Slide slide : slides) used.add(slide.image());
        for (UUID key : db.createQuery("select i.id from HomeImage i", UUID.class).getResultList()) {
            if (!used.contains(IMAGES + key)) db.remove(db.getReference(HomeImage.class, key));
        }
        return result;
    }
}