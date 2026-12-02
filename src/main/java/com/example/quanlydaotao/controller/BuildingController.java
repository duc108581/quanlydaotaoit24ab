package com.example.quanlydaotao.controller;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.quanlydaotao.entity.Building;
import com.example.quanlydaotao.service.BuildingService;

@RestController
@RequestMapping("/api/buildings")
public class BuildingController extends AbstractCrudController<Building> {

    public BuildingController(BuildingService service) {
        super(service);
    }
}
