package com.example.quanlydaotao.controller;

import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.example.quanlydaotao.entity.Room;
import com.example.quanlydaotao.service.RoomService;

@RestController
@RequestMapping("/api/rooms")
public class RoomController extends AbstractCrudController<Room> {

    public RoomController(RoomService service) {
        super(service);
    }
}
