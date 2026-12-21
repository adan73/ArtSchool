
package com.artschool.backend.controller;

import com.artschool.backend.HostAccess;

import com.artschool.backend.model.ShopProduct;
import com.artschool.backend.repository.ShopRepository;

import org.springframework.web.bind.annotation.*;
import java.util.List;

@CrossOrigin(origins = {HostAccess.LOCAL, HostAccess.PRODUCTION}, allowCredentials = "true")
@RestController
@RequestMapping("/api/shop")
public class ShopController {

    private final ShopRepository shopRepository;

    public ShopController(ShopRepository shopRepository) {
        this.shopRepository = shopRepository;
    }

    @GetMapping
    public List<ShopProduct> getAllProducts() {
        return shopRepository.findAll();
    }

    @GetMapping("/latest")
    public List<ShopProduct> getLatestProducts() {
        return shopRepository
                .findTop4ByOrderByCreatedAtDescIdDesc();
    }
}
