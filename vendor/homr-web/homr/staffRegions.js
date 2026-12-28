const overlapsHorizontally = (staff, other) => !(other.minX > staff.maxX || staff.minX > other.maxX);
export class StaffRegions {
    staffs;
    constructor(staffs) {
        this.staffs = staffs.flatMap((ms) => ms.staffs);
    }
    getStartOfClosestStaffAbove(staff) {
        const above = this.staffs.filter((o) => o.minY < staff.minY && overlapsHorizontally(staff, o)).map((o) => o.maxY);
        return above.length === 0 ? 0 : Math.max(...above);
    }
    getStartOfClosestStaffBelow(staff) {
        const below = this.staffs.filter((o) => o.maxY > staff.maxY && overlapsHorizontally(staff, o)).map((o) => o.minY);
        // Larger than the height of any reasonable image.
        return below.length === 0 ? 1e12 : Math.min(...below);
    }
}
