export function getTodayLocal() {
    return new Date().toLocaleDateString('en-CA');
}

function parseLocalDate(dateStr) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return new Date(year, month - 1, day);
}

export function formatIndoDate(dateStr) {
    if (!dateStr) return '-';
    return parseLocalDate(dateStr).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

export function checkDateRangeAvailability(startDate, endDate, maxCapacity, activeInterns = []) {
    if (!startDate || !endDate) {
        return { isAvailable: true, remainingSeats: maxCapacity, fullDates: [], nextAvailableDate: null };
    }

    const start = parseLocalDate(startDate);
    const end = parseLocalDate(endDate);

    if (start > end) {
        return {
            isAvailable: false,
            remainingSeats: 0,
            fullDates: [],
            nextAvailableDate: null,
            error: 'Tanggal mulai tidak boleh melebihi tanggal selesai.'
        };
    }

    let maxConcurrent = 0;
    const fullDates = [];

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const currentStr = d.toLocaleDateString('en-CA');
        const countOnThisDay = activeInterns.filter(
            (intern) => currentStr >= intern.tanggal_mulai && currentStr <= intern.tanggal_akhir
        ).length;

        if (countOnThisDay > maxConcurrent) maxConcurrent = countOnThisDay;
        if (countOnThisDay >= maxCapacity) fullDates.push(currentStr);
    }

    // Jika ada tanggal penuh, cari tanggal pertama setelah tanggal penuh terakhir yang kembali memiliki kursi kosong
    let nextAvailableDate = null;
    if (fullDates.length > 0) {
        const lastFull = parseLocalDate(fullDates[fullDates.length - 1]);
        for (let i = 1; i <= 365; i++) {
            const candidate = new Date(lastFull);
            candidate.setDate(candidate.getDate() + i);
            const candStr = candidate.toLocaleDateString('en-CA');
            const count = activeInterns.filter(
                (intern) => candStr >= intern.tanggal_mulai && candStr <= intern.tanggal_akhir
            ).length;
            if (count < maxCapacity) {
                nextAvailableDate = candStr;
                break;
            }
        }
    }

    return {
        isAvailable: fullDates.length === 0,
        remainingSeats: Math.max(0, maxCapacity - maxConcurrent),
        fullDates,
        nextAvailableDate,
    };
}

/**
 * Mengambil ringkasan periode yang sudah penuh pada suatu divisi mulai hari ini ke depan
 */
export function getBookedPeriods(maxCapacity, activeInterns = []) {
    const todayStr = getTodayLocal();
    const futureInterns = activeInterns.filter((i) => i.tanggal_akhir >= todayStr);
    if (futureInterns.length === 0) return [];

    // Kumpulkan semua titik perubahan tanggal (mulai & H+1 selesai)
    const points = new Set([todayStr]);
    futureInterns.forEach((i) => {
        if (i.tanggal_mulai >= todayStr) points.add(i.tanggal_mulai);
        const nextDay = parseLocalDate(i.tanggal_akhir);
        nextDay.setDate(nextDay.getDate() + 1);
        points.add(nextDay.toLocaleDateString('en-CA'));
    });

    const sorted = Array.from(points).sort();
    const fullRanges = [];

    for (let idx = 0; idx < sorted.length - 1; idx++) {
        const segStart = sorted[idx];
        const segEndObj = parseLocalDate(sorted[idx + 1]);
        segEndObj.setDate(segEndObj.getDate() - 1);
        const segEnd = segEndObj.toLocaleDateString('en-CA');

        if (segStart > segEnd) continue;

        const count = futureInterns.filter(
            (i) => segStart >= i.tanggal_mulai && segStart <= i.tanggal_akhir
        ).length;

        if (count >= maxCapacity) {
            // Gabungkan jika menyambung dengan rentang penuh sebelumnya
            const prev = fullRanges[fullRanges.length - 1];
            if (prev) {
                const prevNext = parseLocalDate(prev.end);
                prevNext.setDate(prevNext.getDate() + 1);
                if (prevNext.toLocaleDateString('en-CA') === segStart) {
                    prev.end = segEnd;
                    continue;
                }
            }
            fullRanges.push({ start: segStart, end: segEnd });
        }
    }

    return fullRanges;
}