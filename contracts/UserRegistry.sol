// SPDX-License-Identifier: MIT
pragma solidity ^0.8.9;

/**
 * @title UserRegistry
 * @dev Replicates the patient, doctor, and hospitals tables from the SQL database.
 * The server.js backend is the "owner" of this contract and performs all writes.
 */
contract UserRegistry {

    // --- STRUCTS ---
    // Replicates the 'patient' table
    struct Patient {
        uint patient_id;
        string name;
        string email;
        string password; // Stores the hashed password
        string contact_number;
        string patientAddress; // <-- FIX: Renamed from 'address'
        string gender;
        string dob;
        bool isValue; // To check if a patient exists
    }

    // Replicates the 'doctor' table
    struct Doctor {
        uint doctor_id;
        string name;
        string email;
        string password; // Stores the hashed password
        string contact_number;
        string specialization;
        string availability_status;
        string hospital_name;
        string verification_status; // 'Pending', 'Approved', 'Rejected'
        bool isValue;
    }

    // Replicates the 'hospitals' table
    struct Hospital {
        uint id;
        string hospital_name;
        string email;
        string password; // Stores the hashed password
        string phone;
        string hospitalAddress; // <-- FIX: Renamed from 'address'
        uint num_beds;
        string specialties;
        bool isValue;
    }

    // --- STATE VARIABLES ---

    // Next IDs to replicate AUTO_INCREMENT
    uint public nextPatientId;
    uint public nextDoctorId;
    uint public nextHospitalId;

    // Mappings from ID to Struct
    mapping(uint => Patient) public patients;
    mapping(uint => Doctor) public doctors;
    mapping(uint => Hospital) public hospitals;

    // Mappings for unique lookups (replicating SQL UNIQUE KEY)
    mapping(string => uint) public patientEmailToId;
    mapping(string => uint) public patientNameToId; // For login as per original code
    mapping(string => uint) public doctorEmailToId;
    mapping(string => uint) public hospitalEmailToId;
    mapping(string => uint) public hospitalNameToId;

    // Mappings for relationships (replicating SQL JOINs)
    mapping(string => uint[]) public hospitalNameToDoctorIds;
    uint[] public allHospitalIds;
    uint[] public allDoctorIds;

    // --- EVENTS ---
    event PatientRegistered(uint patientId, string name, string email);
    event DoctorRegistered(uint doctorId, string name, string email, string hospitalName);
    event HospitalRegistered(uint hospitalId, string hospitalName, string email);
    event DoctorStatusUpdated(uint doctorId, string status);


    // --- PATIENT FUNCTIONS ---
    
    function registerPatient(
        string memory name, string memory email, string memory password,
        string memory contact_number, string memory _patientAddress, string memory gender, string memory dob
    ) public returns (uint) {
        require(patientEmailToId[email] == 0, "Email already exists");
        require(patientNameToId[name] == 0, "Name already exists");

        uint id = nextPatientId;
        patients[id] = Patient({
            patient_id: id,
            name: name,
            email: email,
            password: password,
            contact_number: contact_number,
            patientAddress: _patientAddress, // <-- FIX: Using new name
            gender: gender,
            dob: dob,
            isValue: true
        });

        patientEmailToId[email] = id;
        patientNameToId[name] = id;
        nextPatientId++;
        emit PatientRegistered(id, name, email);
        return id;
    }

    function getPatientByName(string memory name) public view returns (Patient memory) {
        uint id = patientNameToId[name];
        return patients[id];
    }

    // --- DOCTOR FUNCTIONS ---

    function registerDoctor(
        string memory name, string memory email, string memory password,
        string memory contact_number, string memory specialization, string memory availability_status,
        string memory hospital_name
    ) public returns (uint) {
        require(doctorEmailToId[email] == 0, "Email already exists");

        uint id = nextDoctorId;
        doctors[id] = Doctor({
            doctor_id: id,
            name: name,
            email: email,
            password: password,
            contact_number: contact_number,
            specialization: specialization,
            availability_status: availability_status,
            hospital_name: hospital_name,
            verification_status: "Pending", // Default
            isValue: true
        });

        doctorEmailToId[email] = id;
        hospitalNameToDoctorIds[hospital_name].push(id);
        allDoctorIds.push(id);
        nextDoctorId++;
        emit DoctorRegistered(id, name, email, hospital_name);
        return id;
    }

    function getDoctorByEmail(string memory email) public view returns (Doctor memory) {
        uint id = doctorEmailToId[email];
        return doctors[id];
    }

    function verifyDoctor(uint _doctorId, string memory _status) public {
        require(doctors[_doctorId].isValue, "Doctor not found");
        doctors[_doctorId].verification_status = _status;
        emit DoctorStatusUpdated(_doctorId, _status);
    }

    function getDoctorsForHospital(string memory _hospitalName) public view returns (uint[] memory) {
        return hospitalNameToDoctorIds[_hospitalName];
    }
    
    // --- HOSPITAL FUNCTIONS ---

    function registerHospital(
        string memory hospital_name, string memory email, string memory password,
        string memory phone, string memory _hospitalAddress, uint num_beds, string memory specialties
    ) public returns (uint) {
        require(hospitalEmailToId[email] == 0, "Email already exists");
        require(hospitalNameToId[hospital_name] == 0, "Name already exists");
        
        uint id = nextHospitalId;
        hospitals[id] = Hospital({
            id: id,
            hospital_name: hospital_name,
            email: email,
            password: password,
            phone: phone,
            hospitalAddress: _hospitalAddress, // <-- FIX: Using new name
            num_beds: num_beds,
            specialties: specialties,
            isValue: true
        });
        
        hospitalEmailToId[email] = id;
        hospitalNameToId[hospital_name] = id;
        allHospitalIds.push(id);
        nextHospitalId++;
        emit HospitalRegistered(id, hospital_name, email);
        return id;
    }
    
    function getHospitalByEmail(string memory email) public view returns (Hospital memory) {
        uint id = hospitalEmailToId[email];
        return hospitals[id];
    }
    
    function getHospitalByName(string memory name) public view returns (Hospital memory) {
        uint id = hospitalNameToId[name];
        return hospitals[id];
    }

    function getAllHospitalIds() public view returns (uint[] memory) {
        return allHospitalIds;
    }

    // --- CONSTRUCTOR ---
    constructor() {
        // Start IDs at 1 to mimic SQL and avoid 0 (which means 'not found')
        nextPatientId = 1;
        nextDoctorId = 1;
        nextHospitalId = 1;
    }
}