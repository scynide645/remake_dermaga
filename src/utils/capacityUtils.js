/**
 * Mengambil tanggal hari ini sesuai zona waktu lokal perangkat (WIB) dalam format YYYY-MM-DD
 */
export function getTodayLocal() {
    return new Date().toLocaleDateString('en-CA');
}

/**
 * Mengubah string YYYY-MM-DD menjadi objek Date waktu lokal (tanpa pergeseran UTC)
 */
function parseLocalDate(dateStr) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
}

/**
 * Mengecek ketersediaan kuota divisi pada rentang tanggal tertentu
 */
export function checkDateRangeAvailability(startDate, endDate, maxCapacity, activeInterns = []) {
    if (!startDate || !endDate) {
        return { isAvailable: true, remainingSeats: maxCapacity, fullDates: [] };
    }

    const start = parseLocalDate(startDate);
    const end = parseLocalDate(endDate);

    if (start > end) {
        return {
            isAvailable: false,
            remainingSeats: 0,
            fullDates: [],
            error: 'Tanggal mulai tidak boleh melebihi tanggal selesai.'
        };
    }

    let maxConcurrent = 0;
    const fullDates = [];

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const currentStr = d.toLocaleDateString('en-CA');

        const countOnThisDay = activeInterns.filter((intern) => {
            return currentStr >= intern.tanggal_mulai && currentStr <= intern.tanggal_akhir;
        }).length;

        if (countOnThisDay > maxConcurrent) {
            maxConcurrent = countOnThisDay;
        }

        if (countOnThisDay >= maxCapacity) {
            fullDates.push(currentStr);
        }
    }

    return {
        isAvailable: fullDates.length === 0,
        remainingSeats: Math.max(0, maxCapacity - maxConcurrent),
        fullDates,
    };
}