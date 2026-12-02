package com.example.quanlydaotao.service;

import java.util.Locale;
import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import com.example.quanlydaotao.entity.Room;
import com.example.quanlydaotao.repository.BuildingRepository;
import com.example.quanlydaotao.repository.RoomRepository;

@Service
public class RoomService extends AbstractCrudService<Room> {

    private final RoomRepository repository;
    private final BuildingRepository buildingRepository;

    public RoomService(RoomRepository repository, BuildingRepository buildingRepository) {
        super(repository);
        this.repository = repository;
        this.buildingRepository = buildingRepository;
    }

    @Override
    public Room create(Room room) {
        validate(room, null);
        return super.create(room);
    }

    @Override
    public Room update(UUID id, Room room) {
        validate(room, id);
        return super.update(id, room);
    }

    private void validate(Room room, UUID currentId) {
        room.setRoomCode(clean(room.getRoomCode()));
        if (room.getRoomCode() != null) {
            room.setRoomCode(room.getRoomCode().toUpperCase(Locale.ROOT));
        }
        room.setRoomName(clean(room.getRoomName()));
        if (room.getRoomCode() == null || room.getRoomName() == null || room.getBuildingId() == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Mã phòng, tên phòng và tòa nhà là bắt buộc");
        }
        if (room.getRoomCode().length() > 50 || room.getRoomName().length() > 255) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Thông tin phòng vượt quá độ dài cho phép");
        }
        var building = buildingRepository.findByIdAndDeletedAtIsNull(room.getBuildingId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Không tìm thấy tòa nhà"));
        if (Boolean.FALSE.equals(building.getIsActive())) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Không thể gắn phòng với tòa nhà đã ngừng hoạt động");
        }
        boolean duplicate = currentId == null
                ? repository.existsByRoomCode(room.getRoomCode())
                : repository.existsByRoomCodeAndIdNot(room.getRoomCode(), currentId);
        if (duplicate) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Mã phòng đã tồn tại");
        }
    }

    private String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
