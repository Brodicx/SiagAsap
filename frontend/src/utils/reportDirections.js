export const getReportDirectionsUrl = (report) => {
    const latitude = Number(report.latitude);
    const longitude = Number(report.longitude);
    const hasCoordinates = report.latitude != null && String(report.latitude).trim() !== '' &&
        report.longitude != null && String(report.longitude).trim() !== '' &&
        Number.isFinite(latitude) && latitude >= -90 && latitude <= 90 &&
        Number.isFinite(longitude) && longitude >= -180 && longitude <= 180;
    const destination = hasCoordinates
        ? `${latitude},${longitude}`
        : report.lokasi_deskripsi?.trim();

    return destination
        ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`
        : null;
};
