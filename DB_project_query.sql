SELECT customer_id, customer_name
FROM Customer
ORDER BY customer_id;

SELECT c.concert_name,GROUP_CONCAT(tz.zone ORDER BY tz.zone SEPARATOR ', ') AS zones
FROM Concert c
JOIN Ticket_zones tz ON c.concert_id = tz.concert_id
GROUP BY c.concert_name;

SELECT c.concert_name, r.round_id, start_time, end_time
FROM Concert c
JOIN Round r ON c.concert_id = r.concert_id
ORDER BY r.round_id;

SELECT t.ticket_id, t.seat_id, t.ticket_price, t.QR_code, s.seat_zone, p.payment_status
FROM Ticket t
JOIN Payment p ON t.ticket_id = p.ticket_id
JOIN Seat s ON t.seat_id = s.seat_id
ORDER BY t.ticket_id;

SELECT COUNT(t.ticket_id)
FROM Ticket t
JOIN Seat s ON t.seat_id = s.seat_id
WHERE seat_status = 'sold';

SELECT SUM(
    CASE 
        WHEN s.seat_status = 'sold' THEN tz.price 
        ELSE 0 
    END
) AS total_revenue
FROM Concert c
LEFT JOIN Round r ON c.concert_id = r.concert_id
LEFT JOIN Seat s ON r.round_id = s.round_id
LEFT JOIN Ticket_zones tz 
       ON tz.concert_id = c.concert_id 
      AND tz.zone = s.seat_zone;

SELECT p.performance_id,p.performer_id,pr.performer_name,p.performance_round
FROM Performance p
JOIN Performer pr ON p.performer_id = pr.performer_id
ORDER BY p.performance_id;
