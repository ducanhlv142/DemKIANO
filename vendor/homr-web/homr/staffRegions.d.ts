import type { MultiStaff, Staff } from './model.ts';
export declare class StaffRegions {
    staffs: Staff[];
    constructor(staffs: MultiStaff[]);
    getStartOfClosestStaffAbove(staff: Staff): number;
    getStartOfClosestStaffBelow(staff: Staff): number;
}
