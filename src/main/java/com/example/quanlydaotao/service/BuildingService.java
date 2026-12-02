package com.example.quanlydaotao.service;

import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.entity.Building;
import com.example.quanlydaotao.repository.BuildingRepository;

@Service
public class BuildingService extends AbstractCrudService<Building> {

    private final BuildingRepository repository;

    public BuildingService(BuildingRepository repository) {
        super(repository);
        this.repository = repository;
    }

    @Override
    public Building create(Building building) {
        validate(building, null);
        return super.create(building);
    }

    @Override
    public Building update(UUID id, Building building) {
        validate(building, id);
        return super.update(id, building);
    }

    private void validate(Building building, UUID currentId) {
        building.setCode(clean(building.getCode()));
        if (building.getCode() != null) {
            building.setCode(building.getCode().toUpperCase(Locale.ROOT));
        }
        building.setName(clean(building.getName()));
        if (building.getCode() == null || building.getName() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Mã và tên tòa nhà là bắt buộc");
        }
        if (building.getCode().length() > 50 || building.getName().length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin tòa nhà vượt quá độ dài cho phép");
        }
        boolean duplicate = currentId == null
                ? repository.existsByCode(building.getCode())
                : repository.existsByCodeAndIdNot(building.getCode(), currentId);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã tòa nhà đã tồn tại");
        }
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
