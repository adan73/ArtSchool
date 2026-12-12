
package com.artschool.backend.repository;

import com.artschool.backend.model.ShopProduct;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ShopRepository
        extends JpaRepository<ShopProduct, Long> {

    List<ShopProduct> findTop4ByOrderByCreatedAtDescIdDesc();

}
