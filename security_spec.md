# Security Specification: Persian Beauty Salon App

## 1. Data Invariants
- A user document can only be created by the authenticated owner or an admin. Users cannot change their own role to "admin" during registration or update.
- Services can only be created, modified, or deleted by administrators.
- Bookings must have a valid `userId`, `dateTime`, and `serviceId`.
- Customers can only read and write their own bookings.
- Administrators can read and write all bookings, services, and discounts.
- Timestamps like `createdAt` must be set to `request.time` upon creation and remain immutable.

## 2. The "Dirty Dozen" Payloads (Denial/Exploit Scenarios)
1. **Privilege Escalation**: Attempt to create a user profile with `"role": "admin"` as a standard client.
2. **Identity Spoofing**: Client attempts to create a Booking with `userId` of another customer.
3. **Admin Service Tampering**: Standard user attempts to modify service prices or details.
4. **Discount Injection**: Standard user attempts to create a discount promo code of 100% off.
5. **Timestamp Tampering**: Customer sets a custom `createdAt` timestamp from years ago.
6. **Value Poisoning**: Booking price set to a negative value or extreme values (e.g. `$999999999`).
7. **Junk ID Attack**: Attempt to inject 10MB of garbage text into the user ID or booking ID.
8. **Booking Status Hijack**: Customer attempts to change a booking status directly to "confirmed" or "completed" without admin/payment approval.
9. **PII Harvesting**: Standard client trying to read or query other users' contact information.
10. **Data Erasure**: Customer attempting to delete past bookings without verification.
11. **Impersonated Contact**: Registering a profile with another user's email or phone.
12. **Orphaned Booking**: Creating a booking for a service that doesn't exist in the system.

## 3. Test Cases (Summary)
The security rules will enforce `PERMISSION_DENIED` on all twelve scenarios listed above.
