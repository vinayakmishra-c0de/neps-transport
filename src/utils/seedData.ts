import {
  AttendanceCode,
  AttendanceRecord,
  SchoolProfile,
  StaffAdvance,
  StaffMember,
  Student,
  TeacherRoutine,
  TransportRoute,
  Vehicle,
  VehicleExpense,
} from './types';
import { getDaysInMonth, getMonthKey, offsetIsoDateFromToday } from './formatters';

export interface SeedDataset {
  school: SchoolProfile;
  vehicles: Vehicle[];
  routes: TransportRoute[];
  students: Student[];
  staff: StaffMember[];
  teacherRoutines: TeacherRoutine[];
  expenses: VehicleExpense[];
  attendance: AttendanceRecord[];
  advances: StaffAdvance[];
}

export function buildSeedDataset(ownerId = 'local_demo'): SeedDataset {
  const monthKey = getMonthKey();
  const daysInMonth = getDaysInMonth(monthKey);
  const todayDay = Math.min(new Date().getDate(), daysInMonth);

  const school: SchoolProfile = {
    ownerId,
    name: 'Saraswati Vidya Mandir Public School',
    address: 'Sector 14, Rohini, New Delhi – 110085',
    phone: '+91 98110 44210',
    academicYear: '2026–2027',
  };

  const staff: StaffMember[] = [
    {
      id: 'stf_1',
      ownerId,
      name: 'Ramesh Kumar Yadav',
      phone: '9811234567',
      emergencyContact: '9811234500',
      address: 'H.No. 42, Sector 16, Rohini, New Delhi',
      role: 'Driver',
      joiningDate: '2022-04-01',
      kycId: 'DL04 20180045219',
      licenseExpiry: offsetIsoDateFromToday(21), // Expiring soon (Yellow alert)
      monthlySalary: 18500,
      allowedPaidLeaves: 2,
      bankUpi: 'rameshyadav@okaxis',
      status: 'Active',
    },
    {
      id: 'stf_2',
      ownerId,
      name: 'Mahesh Singh Negi',
      phone: '9871456789',
      emergencyContact: '9871456700',
      address: 'Gali No. 7, Shalimar Bagh, New Delhi',
      role: 'Driver',
      joiningDate: '2023-07-10',
      kycId: 'DL08 20190088123',
      licenseExpiry: offsetIsoDateFromToday(240),
      monthlySalary: 17500,
      allowedPaidLeaves: 2,
      bankUpi: 'maheshnegi@ybl',
      status: 'Active',
    },
    {
      id: 'stf_3',
      ownerId,
      name: 'Suresh Pal Sharma',
      phone: '9899112233',
      emergencyContact: '9899112299',
      address: 'Flat 103, Pitampura Village, New Delhi',
      role: 'Driver',
      joiningDate: '2024-01-15',
      kycId: 'DL11 20200033441',
      licenseExpiry: offsetIsoDateFromToday(180),
      monthlySalary: 15000,
      allowedPaidLeaves: 2,
      bankUpi: 'sureshpal@paytm',
      status: 'Active',
    },
    {
      id: 'stf_4',
      ownerId,
      name: 'Vikash Verma',
      phone: '9711889900',
      emergencyContact: '9711889911',
      address: 'B-19, Prashant Vihar, New Delhi',
      role: 'Co-pilot',
      joiningDate: '2023-08-01',
      kycId: 'AADHAAR XXXX-4821',
      licenseExpiry: '',
      monthlySalary: 11500,
      allowedPaidLeaves: 2,
      bankUpi: 'vikashverma@oksbi',
      status: 'Active',
    },
    {
      id: 'stf_5',
      ownerId,
      name: 'Sunita Devi',
      phone: '9818223344',
      emergencyContact: '9818223300',
      address: 'C-54, Sector 11, Rohini, New Delhi',
      role: 'Co-pilot',
      joiningDate: '2024-03-01',
      kycId: 'AADHAAR XXXX-7190',
      licenseExpiry: '',
      monthlySalary: 10500,
      allowedPaidLeaves: 2,
      bankUpi: 'sunitadevi@ybl',
      status: 'Active',
    },
    {
      id: 'stf_6',
      ownerId,
      name: 'Anil Kumar Gupta',
      phone: '9910556677',
      emergencyContact: '9910556600',
      address: 'D-12, Model Town, New Delhi',
      role: 'Accountant',
      joiningDate: '2021-06-01',
      kycId: 'AADHAAR XXXX-9012',
      licenseExpiry: '',
      monthlySalary: 26000,
      allowedPaidLeaves: 2,
      bankUpi: 'anilgupta@okhdfcbank',
      status: 'Active',
    },
    {
      id: 'stf_7',
      ownerId,
      name: 'Priya Sharma',
      phone: '9811776655',
      emergencyContact: '9811776600',
      address: 'B-21, Sector 13, Rohini, New Delhi',
      role: 'Teacher',
      joiningDate: '2021-04-01',
      kycId: 'AADHAAR XXXX-5543',
      licenseExpiry: '',
      monthlySalary: 34000,
      allowedPaidLeaves: 2,
      bankUpi: 'priyasharma@okhdfcbank',
      status: 'Active',
    },
    {
      id: 'stf_8',
      ownerId,
      name: 'Rajeshwari Nair',
      phone: '9871224466',
      emergencyContact: '9871224400',
      address: 'E-14, Pitampura, New Delhi',
      role: 'Teacher',
      joiningDate: '2022-07-01',
      kycId: 'AADHAAR XXXX-3319',
      licenseExpiry: '',
      monthlySalary: 31500,
      allowedPaidLeaves: 2,
      bankUpi: 'rajeshwarinair@ybl',
      status: 'Active',
    },
    {
      id: 'stf_9',
      ownerId,
      name: 'Amit Kumar Mishra',
      phone: '9899445511',
      emergencyContact: '9899445500',
      address: 'H-3, Sector 9, Rohini, New Delhi',
      role: 'Teacher',
      joiningDate: '2023-04-10',
      kycId: 'AADHAAR XXXX-8824',
      licenseExpiry: '',
      monthlySalary: 29000,
      allowedPaidLeaves: 2,
      bankUpi: 'amitmishra@oksbi',
      status: 'Active',
    },
    {
      id: 'stf_10',
      ownerId,
      name: 'Neha Agarwal',
      phone: '9717332299',
      emergencyContact: '9717332200',
      address: 'A-49, Prashant Vihar, New Delhi',
      role: 'Teacher',
      joiningDate: '2024-04-01',
      kycId: 'AADHAAR XXXX-6408',
      licenseExpiry: '',
      monthlySalary: 27500,
      allowedPaidLeaves: 2,
      bankUpi: 'nehaagarwal@okaxis',
      status: 'Active',
    },
  ];

  const teacherRoutines: TeacherRoutine[] = [
    {
      id: 'stf_7',
      ownerId,
      staffId: 'stf_7',
      classTeacherOf: '8-A',
      subjects: 'Mathematics, Physics',
      qualification: 'M.Sc. Mathematics, B.Ed.',
      roomNumber: 'Room 204',
      schedule: {
        Mon: {
          '1': { className: '8-A', subject: 'Maths', room: '204' },
          '2': { className: '7-B', subject: 'Maths', room: '201' },
          '4': { className: '8-B', subject: 'Maths', room: '205' },
          '5': { className: '6-A', subject: 'Physics', room: 'Lab 1' },
          '7': { className: '8-A', subject: 'Physics', room: '204' },
        },
        Tue: {
          '1': { className: '8-A', subject: 'Maths', room: '204' },
          '3': { className: '7-A', subject: 'Maths', room: '200' },
          '5': { className: '8-B', subject: 'Maths', room: '205' },
          '6': { className: '6-B', subject: 'Maths', room: '108' },
          '8': { className: '8-A', subject: 'Remedial', room: '204' },
        },
        Wed: {
          '1': { className: '8-A', subject: 'Maths', room: '204' },
          '2': { className: '6-A', subject: 'Maths', room: '107' },
          '4': { className: '7-B', subject: 'Maths', room: '201' },
          '6': { className: '8-B', subject: 'Physics', room: 'Lab 1' },
        },
        Thu: {
          '1': { className: '8-A', subject: 'Maths', room: '204' },
          '2': { className: '7-A', subject: 'Maths', room: '200' },
          '4': { className: '8-A', subject: 'Physics', room: '204' },
          '5': { className: '7-B', subject: 'Maths', room: '201' },
          '7': { className: '8-B', subject: 'Maths', room: '205' },
        },
        Fri: {
          '1': { className: '8-A', subject: 'Maths', room: '204' },
          '3': { className: '6-B', subject: 'Maths', room: '108' },
          '5': { className: '7-A', subject: 'Maths', room: '200' },
          '7': { className: '8-A', subject: 'Lab Activity', room: 'Lab 1' },
        },
        Sat: {
          '1': { className: '8-A', subject: 'Maths Test', room: '204' },
          '2': { className: '8-B', subject: 'Maths', room: '205' },
          '4': { className: '7-B', subject: 'Doubts', room: '201' },
        },
      },
    },
    {
      id: 'stf_8',
      ownerId,
      staffId: 'stf_8',
      classTeacherOf: '5-A',
      subjects: 'English, Grammar',
      qualification: 'M.A. English, B.Ed.',
      roomNumber: 'Room 104',
      schedule: {
        Mon: {
          '1': { className: '5-A', subject: 'English', room: '104' },
          '3': { className: '6-A', subject: 'English', room: '107' },
          '4': { className: '5-B', subject: 'Grammar', room: '105' },
          '6': { className: '4-A', subject: 'English', room: '101' },
          '7': { className: '7-A', subject: 'Grammar', room: '200' },
        },
        Tue: {
          '1': { className: '5-A', subject: 'English', room: '104' },
          '2': { className: '4-B', subject: 'English', room: '102' },
          '4': { className: '6-A', subject: 'Grammar', room: '107' },
          '6': { className: '5-B', subject: 'English', room: '105' },
        },
        Wed: {
          '1': { className: '5-A', subject: 'Grammar', room: '104' },
          '3': { className: '4-A', subject: 'English', room: '101' },
          '5': { className: '7-A', subject: 'English', room: '200' },
          '7': { className: '6-B', subject: 'English', room: '108' },
        },
        Thu: {
          '1': { className: '5-A', subject: 'English', room: '104' },
          '3': { className: '5-B', subject: 'English', room: '105' },
          '5': { className: '4-B', subject: 'Grammar', room: '102' },
          '6': { className: '6-A', subject: 'English', room: '107' },
        },
        Fri: {
          '1': { className: '5-A', subject: 'Reading', room: '104' },
          '2': { className: '7-A', subject: 'English', room: '200' },
          '4': { className: '4-A', subject: 'Grammar', room: '101' },
          '6': { className: '6-B', subject: 'English', room: '108' },
        },
        Sat: {
          '1': { className: '5-A', subject: 'English Quiz', room: '104' },
          '3': { className: '5-B', subject: 'English', room: '105' },
        },
      },
    },
    {
      id: 'stf_9',
      ownerId,
      staffId: 'stf_9',
      classTeacherOf: '7-A',
      subjects: 'Science, EVS',
      qualification: 'M.Sc. Biology, B.Ed.',
      roomNumber: 'Room 200',
      schedule: {
        Mon: {
          '1': { className: '7-A', subject: 'Science', room: '200' },
          '2': { className: '5-A', subject: 'EVS', room: '104' },
          '3': { className: '8-A', subject: 'Biology', room: 'Lab 2' },
          '5': { className: '7-B', subject: 'Science', room: '201' },
          '8': { className: '6-B', subject: 'Science', room: '108' },
        },
        Tue: {
          '1': { className: '7-A', subject: 'Science', room: '200' },
          '2': { className: '6-A', subject: 'Science', room: '107' },
          '4': { className: '8-B', subject: 'Biology', room: 'Lab 2' },
          '7': { className: '5-B', subject: 'EVS', room: '105' },
        },
        Wed: {
          '1': { className: '7-A', subject: 'Science', room: '200' },
          '2': { className: '7-B', subject: 'Science', room: '201' },
          '4': { className: '5-A', subject: 'EVS', room: '104' },
          '6': { className: '8-A', subject: 'Biology', room: '204' },
        },
        Thu: {
          '1': { className: '7-A', subject: 'Science', room: '200' },
          '3': { className: '6-A', subject: 'Science', room: '107' },
          '5': { className: '8-A', subject: 'Lab', room: 'Lab 2' },
          '7': { className: '5-A', subject: 'EVS', room: '104' },
        },
        Fri: {
          '1': { className: '7-A', subject: 'Science', room: '200' },
          '3': { className: '7-B', subject: 'Lab', room: 'Lab 2' },
          '4': { className: '8-B', subject: 'Biology', room: '205' },
          '6': { className: '5-B', subject: 'EVS', room: '105' },
        },
        Sat: {
          '1': { className: '7-A', subject: 'Lab Review', room: '200' },
          '2': { className: '6-A', subject: 'Science', room: '107' },
          '3': { className: '8-A', subject: 'Biology', room: '204' },
        },
      },
    },
    {
      id: 'stf_10',
      ownerId,
      staffId: 'stf_10',
      classTeacherOf: '3-B',
      subjects: 'Hindi, Social Studies',
      qualification: 'M.A. Hindi, D.El.Ed.',
      roomNumber: 'Room 103',
      schedule: {
        Mon: {
          '1': { className: '3-B', subject: 'Hindi', room: '103' },
          '3': { className: '4-A', subject: 'Hindi', room: '101' },
          '4': { className: '6-B', subject: 'Social Sci', room: '108' },
          '6': { className: '5-A', subject: 'Hindi', room: '104' },
        },
        Tue: {
          '1': { className: '3-B', subject: 'Hindi', room: '103' },
          '3': { className: '3-A', subject: 'Hindi', room: '100' },
          '5': { className: '4-B', subject: 'Social Sci', room: '102' },
          '7': { className: '6-A', subject: 'Hindi', room: '107' },
        },
        Wed: {
          '1': { className: '3-B', subject: 'EVS', room: '103' },
          '4': { className: '4-A', subject: 'Social Sci', room: '101' },
          '5': { className: '5-B', subject: 'Hindi', room: '105' },
          '7': { className: '3-A', subject: 'Hindi', room: '100' },
        },
        Thu: {
          '1': { className: '3-B', subject: 'Hindi', room: '103' },
          '2': { className: '5-A', subject: 'Hindi', room: '104' },
          '4': { className: '4-B', subject: 'Hindi', room: '102' },
          '6': { className: '6-B', subject: 'Social Sci', room: '108' },
        },
        Fri: {
          '1': { className: '3-B', subject: 'Hindi', room: '103' },
          '2': { className: '4-A', subject: 'Hindi', room: '101' },
          '5': { className: '6-A', subject: 'Hindi', room: '107' },
          '7': { className: '3-A', subject: 'Art & Craft', room: '100' },
        },
        Sat: {
          '1': { className: '3-B', subject: 'Reading', room: '103' },
          '2': { className: '5-B', subject: 'Hindi', room: '105' },
        },
      },
    },
  ];

  const routes: TransportRoute[] = [
    {
      id: 'rt_1',
      ownerId,
      name: 'Rohini Sector 11–16 Loop',
      code: 'R-01',
      area: 'Rohini North & East',
      status: 'Active',
      stops: [
        { id: 'stp_1', name: 'Rithala Metro Gate 2', pickupTime: '07:05 AM', dropTime: '02:35 PM', monthlyFee: 1600 },
        { id: 'stp_2', name: 'Sector 11 Mother Dairy', pickupTime: '07:15 AM', dropTime: '02:25 PM', monthlyFee: 1500 },
        { id: 'stp_3', name: 'Sector 15 G3S Mall', pickupTime: '07:28 AM', dropTime: '02:15 PM', monthlyFee: 1400 },
        { id: 'stp_4', name: 'Sector 16 Main Market', pickupTime: '07:40 AM', dropTime: '02:05 PM', monthlyFee: 1200 },
      ],
    },
    {
      id: 'rt_2',
      ownerId,
      name: 'Pitampura & Shalimar Express',
      code: 'R-02',
      area: 'Pitampura & Shalimar Bagh',
      status: 'Active',
      stops: [
        { id: 'stp_5', name: 'Shalimar Bagh Club', pickupTime: '07:10 AM', dropTime: '02:30 PM', monthlyFee: 1800 },
        { id: 'stp_6', name: 'Kohat Enclave Metro', pickupTime: '07:22 AM', dropTime: '02:20 PM', monthlyFee: 1600 },
        { id: 'stp_7', name: 'Netaji Subhash Place', pickupTime: '07:35 AM', dropTime: '02:10 PM', monthlyFee: 1500 },
      ],
    },
    {
      id: 'rt_3',
      ownerId,
      name: 'Prashant Vihar Feeder',
      code: 'R-03',
      area: 'Prashant Vihar & Sector 9',
      status: 'Active',
      stops: [
        { id: 'stp_8', name: 'Prashant Vihar Chowk', pickupTime: '07:20 AM', dropTime: '02:20 PM', monthlyFee: 1300 },
        { id: 'stp_9', name: 'Sector 9 Rajapur', pickupTime: '07:30 AM', dropTime: '02:10 PM', monthlyFee: 1200 },
        { id: 'stp_10', name: 'Japani Park Gate 1', pickupTime: '07:42 AM', dropTime: '02:00 PM', monthlyFee: 1100 },
      ],
    },
  ];

  const vehicles: Vehicle[] = [
    {
      id: 'veh_1',
      ownerId,
      vehicleNumber: 'DL 1P C 4521',
      type: 'Bus',
      capacity: 32,
      routeId: 'rt_1',
      driverId: 'stf_1',
      copilotId: 'stf_4',
      documents: [
        { id: 'doc_1_1', name: 'Insurance', expiryDate: offsetIsoDateFromToday(12) }, // Warning (<= 30 days)
        { id: 'doc_1_2', name: 'Fitness Certificate', expiryDate: offsetIsoDateFromToday(145) },
        { id: 'doc_1_3', name: 'PUC', expiryDate: offsetIsoDateFromToday(78) },
        { id: 'doc_1_4', name: 'Road Permit', expiryDate: offsetIsoDateFromToday(310) },
      ],
      status: 'Active',
    },
    {
      id: 'veh_2',
      ownerId,
      vehicleNumber: 'DL 1P B 8830',
      type: 'Van',
      capacity: 5, // Deliberately tight so adding 1 more triggers overload warning!
      routeId: 'rt_2',
      driverId: 'stf_2',
      copilotId: 'stf_5',
      documents: [
        { id: 'doc_2_1', name: 'Insurance', expiryDate: offsetIsoDateFromToday(190) },
        { id: 'doc_2_2', name: 'Fitness Certificate', expiryDate: offsetIsoDateFromToday(92) },
        { id: 'doc_2_3', name: 'PUC', expiryDate: offsetIsoDateFromToday(-6) }, // Expired (Red alert!)
        { id: 'doc_2_4', name: 'Road Permit', expiryDate: offsetIsoDateFromToday(220) },
      ],
      status: 'Active',
    },
    {
      id: 'veh_3',
      ownerId,
      vehicleNumber: 'DL 1R A 2194',
      type: 'Auto',
      capacity: 6,
      routeId: 'rt_3',
      driverId: 'stf_3',
      copilotId: '',
      documents: [
        { id: 'doc_3_1', name: 'Insurance', expiryDate: offsetIsoDateFromToday(110) },
        { id: 'doc_3_2', name: 'Fitness Certificate', expiryDate: offsetIsoDateFromToday(28) }, // Warning
        { id: 'doc_3_3', name: 'PUC', expiryDate: offsetIsoDateFromToday(130) },
      ],
      status: 'Active',
    },
  ];

  const students: Student[] = [
    // Vehicle 1 (Bus, 6 students)
    { id: 'stu_1', ownerId, name: 'Aarav Sharma', className: '5-A', fatherName: 'Rajesh Sharma', phone: '9810123401', address: 'A-12, Rithala Extension', vehicleId: 'veh_1', routeId: 'rt_1', stopName: 'Rithala Metro Gate 2', timing: '07:05 AM', monthlyFee: 1600, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_2', ownerId, name: 'Ananya Verma', className: '3-B', fatherName: 'Sandeep Verma', phone: '9810123402', address: 'B-44, Sector 11, Rohini', vehicleId: 'veh_1', routeId: 'rt_1', stopName: 'Sector 11 Mother Dairy', timing: '07:15 AM', monthlyFee: 1500, feeStatus: 'Pending', status: 'Active' },
    { id: 'stu_3', ownerId, name: 'Kabir Malhotra', className: '7-A', fatherName: 'Vivek Malhotra', phone: '9810123403', address: 'C-8, Sector 11, Rohini', vehicleId: 'veh_1', routeId: 'rt_1', stopName: 'Sector 11 Mother Dairy', timing: '07:15 AM', monthlyFee: 1500, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_4', ownerId, name: 'Diya Agarwal', className: '4-C', fatherName: 'Manoj Agarwal', phone: '9810123404', address: 'E-21, Sector 15, Rohini', vehicleId: 'veh_1', routeId: 'rt_1', stopName: 'Sector 15 G3S Mall', timing: '07:28 AM', monthlyFee: 1400, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_5', ownerId, name: 'Reyansh Joshi', className: '6-B', fatherName: 'Harish Joshi', phone: '9810123405', address: 'F-9, Sector 15, Rohini', vehicleId: 'veh_1', routeId: 'rt_1', stopName: 'Sector 15 G3S Mall', timing: '07:28 AM', monthlyFee: 1400, feeStatus: 'Pending', status: 'Active' },
    { id: 'stu_6', ownerId, name: 'Myra Nair', className: '2-A', fatherName: 'Prakash Nair', phone: '9810123406', address: 'G-33, Sector 16, Rohini', vehicleId: 'veh_1', routeId: 'rt_1', stopName: 'Sector 16 Main Market', timing: '07:40 AM', monthlyFee: 1200, feeStatus: 'Paid', status: 'Active' },

    // Vehicle 2 (Van, 5/5 full capacity)
    { id: 'stu_7', ownerId, name: 'Vihaan Kapoor', className: '8-A', fatherName: 'Deepak Kapoor', phone: '9810223407', address: '14, Shalimar Bagh West', vehicleId: 'veh_2', routeId: 'rt_2', stopName: 'Shalimar Bagh Club', timing: '07:10 AM', monthlyFee: 1800, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_8', ownerId, name: 'Ishaan Bansal', className: '5-B', fatherName: 'Nitin Bansal', phone: '9810223408', address: '28, Shalimar Bagh West', vehicleId: 'veh_2', routeId: 'rt_2', stopName: 'Shalimar Bagh Club', timing: '07:10 AM', monthlyFee: 1800, feeStatus: 'Pending', status: 'Active' },
    { id: 'stu_9', ownerId, name: 'Saanvi Mehta', className: '1-A', fatherName: 'Amit Mehta', phone: '9810223409', address: 'K-19, Kohat Enclave', vehicleId: 'veh_2', routeId: 'rt_2', stopName: 'Kohat Enclave Metro', timing: '07:22 AM', monthlyFee: 1600, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_10', ownerId, name: 'Advait Tiwari', className: '6-A', fatherName: 'Sanjay Tiwari', phone: '9810223410', address: 'K-40, Kohat Enclave', vehicleId: 'veh_2', routeId: 'rt_2', stopName: 'Kohat Enclave Metro', timing: '07:22 AM', monthlyFee: 1600, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_11', ownerId, name: 'Prisha Saxena', className: '4-A', fatherName: 'Alok Saxena', phone: '9810223411', address: 'P-6, Netaji Subhash Place', vehicleId: 'veh_2', routeId: 'rt_2', stopName: 'Netaji Subhash Place', timing: '07:35 AM', monthlyFee: 1500, feeStatus: 'Pending', status: 'Active' },

    // Vehicle 3 (Auto, 4 students)
    { id: 'stu_12', ownerId, name: 'Arjun Kulkarni', className: '3-A', fatherName: 'Milind Kulkarni', phone: '9810323412', address: 'B-102, Prashant Vihar', vehicleId: 'veh_3', routeId: 'rt_3', stopName: 'Prashant Vihar Chowk', timing: '07:20 AM', monthlyFee: 1300, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_13', ownerId, name: 'Kavya Chauhan', className: '2-B', fatherName: 'Dinesh Chauhan', phone: '9810323413', address: 'C-17, Sector 9, Rohini', vehicleId: 'veh_3', routeId: 'rt_3', stopName: 'Sector 9 Rajapur', timing: '07:30 AM', monthlyFee: 1200, feeStatus: 'Paid', status: 'Active' },
    { id: 'stu_14', ownerId, name: 'Dhruv Mishra', className: '5-C', fatherName: 'Rakesh Mishra', phone: '9810323414', address: 'D-8, Sector 9, Rohini', vehicleId: 'veh_3', routeId: 'rt_3', stopName: 'Sector 9 Rajapur', timing: '07:30 AM', monthlyFee: 1200, feeStatus: 'Pending', status: 'Active' },
    { id: 'stu_15', ownerId, name: 'Riya Chaudhary', className: '1-B', fatherName: 'Sunil Chaudhary', phone: '9810323415', address: 'H-5, Near Japani Park', vehicleId: 'veh_3', routeId: 'rt_3', stopName: 'Japani Park Gate 1', timing: '07:42 AM', monthlyFee: 1100, feeStatus: 'Paid', status: 'Active' },
  ];

  const expenseDate = (day: number) => `${monthKey}-${String(Math.min(day, daysInMonth)).padStart(2, '0')}`;

  const expenses: VehicleExpense[] = [
    { id: 'exp_1', ownerId, vehicleId: 'veh_1', monthKey, date: expenseDate(4), category: 'Diesel', amount: 4200, note: 'IndianOil pump Sector 15 refill' },
    { id: 'exp_2', ownerId, vehicleId: 'veh_1', monthKey, date: expenseDate(11), category: 'Repair/Maintenance', amount: 1450, note: 'Front wiper blade & brake adjustment' },
    { id: 'exp_3', ownerId, vehicleId: 'veh_2', monthKey, date: expenseDate(5), category: 'Diesel', amount: 3100, note: 'BPCL pump Shalimar Bagh' },
    { id: 'exp_4', ownerId, vehicleId: 'veh_2', monthKey, date: expenseDate(9), category: 'Repair/Maintenance', amount: 2600, note: 'Tyre alignment & clutch cable' },
    { id: 'exp_5', ownerId, vehicleId: 'veh_3', monthKey, date: expenseDate(6), category: 'Diesel', amount: 1150, note: 'CNG & fuel refill' },
  ];

  // Seed realistic attendance up to today
  const attendance: AttendanceRecord[] = staff.map((member, idx) => {
    const days: Record<string, AttendanceCode> = {};
    const maxDay = Math.max(1, todayDay);
    for (let d = 1; d <= maxDay; d++) {
      const dateObj = new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)) - 1, d);
      const dayKey = String(d).padStart(2, '0');
      if (dateObj.getDay() === 0) {
        days[dayKey] = 'HL'; // Sunday holiday
      } else if (idx === 0 && d === Math.min(5, maxDay)) {
        days[dayKey] = 'A';
      } else if (idx === 0 && d === Math.min(10, maxDay)) {
        days[dayKey] = 'HD';
      } else if (idx === 1 && (d === Math.min(3, maxDay) || d === Math.min(8, maxDay) || d === Math.min(12, maxDay))) {
        days[dayKey] = 'A';
      } else if (idx === 3 && d === Math.min(6, maxDay)) {
        days[dayKey] = 'HD';
      } else if (idx === 4 && d === Math.min(7, maxDay)) {
        days[dayKey] = 'A';
      } else if (idx === 2 && d === todayDay) {
        // Leave one driver unmarked/absent today for realistic ratio
        days[dayKey] = 'A';
      } else {
        days[dayKey] = 'P';
      }
    }
    return {
      id: `${member.id}_${monthKey}`,
      ownerId,
      staffId: member.id,
      monthKey,
      days,
    };
  });

  const advances: StaffAdvance[] = [
    { id: 'adv_1', ownerId, staffId: 'stf_1', monthKey, date: expenseDate(8), amount: 3000, note: 'Family medical expense' },
    { id: 'adv_2', ownerId, staffId: 'stf_2', monthKey, date: expenseDate(10), amount: 2500, note: 'Festival cash advance' },
    { id: 'adv_3', ownerId, staffId: 'stf_4', monthKey, date: expenseDate(12), amount: 1500, note: 'Bike repair udhaar' },
  ];

  return {
    school,
    vehicles,
    routes,
    students,
    staff,
    teacherRoutines,
    expenses,
    attendance,
    advances,
  };
}
