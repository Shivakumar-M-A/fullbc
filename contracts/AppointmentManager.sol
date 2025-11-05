// SPDX-License-Identifier: MIT
pragma solidity ^0.8.9;

/**
 * @title AppointmentManager
 * @dev Replicates the 'appointment' table from the SQL database.
 * The server.js backend is the "owner" of this contract and performs all writes.
 */
contract AppointmentManager {

    // --- STRUCT ---
    // Replicates the 'appointment' table
    struct Appointment {
        uint appointment_id;
        string consulting_id;
        uint patient_id;
        uint doctor_id;
        string appointment_time; // Store as string to match JS Date string
        string status; // 'Pending', 'Approved', 'Rejected'
        bool isValue;
    }

    // --- STATE VARIABLES ---
    uint public nextAppointmentId;
    
    // Mappings from ID to Struct
    mapping(uint => Appointment) public appointments;
    
    // Mappings for fast lookups (for dashboards)
    mapping(uint => uint[]) public patientToAppointmentIds;
    mapping(uint => uint[]) public doctorToAppointmentIds;
    uint[] public allAppointmentIds; // For hospital 'all' query

    // --- EVENTS ---
    event AppointmentBooked(uint appointmentId, uint patientId, uint doctorId);
    event AppointmentStatusUpdated(uint appointmentId, string status);

    // --- FUNCTIONS ---
    
    function bookAppointment(
        string memory consulting_id,
        uint patient_id,
        uint doctor_id,
        string memory appointment_time
    ) public returns (uint) {
        
        uint id = nextAppointmentId;
        appointments[id] = Appointment({
            appointment_id: id,
            consulting_id: consulting_id,
            patient_id: patient_id,
            doctor_id: doctor_id,
            appointment_time: appointment_time,
            status: "Pending",
            isValue: true
        });

        patientToAppointmentIds[patient_id].push(id);
        doctorToAppointmentIds[doctor_id].push(id);
        allAppointmentIds.push(id);
        
        nextAppointmentId++;
        emit AppointmentBooked(id, patient_id, doctor_id);
        return id;
    }

    function updateAppointmentStatus(uint _appointmentId, string memory _status) public {
        require(appointments[_appointmentId].isValue, "Appointment not found");
        appointments[_appointmentId].status = _status;
        emit AppointmentStatusUpdated(_appointmentId, _status);
    }

    // --- GETTER FUNCTIONS ---
    
    function getAppointmentsForPatient(uint _patientId) public view returns (uint[] memory) {
        return patientToAppointmentIds[_patientId];
    }
    
    function getAppointmentsForDoctor(uint _doctorId) public view returns (uint[] memory) {
        return doctorToAppointmentIds[_doctorId];
    }
    
    function getAllAppointmentIds() public view returns (uint[] memory) {
        return allAppointmentIds;
    }

    // --- CONSTRUCTOR ---
    constructor() {
        nextAppointmentId = 1; // Start at 1
    }
}