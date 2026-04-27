import { pool } from '../config/db.js';

export const LoanModel = {
  async createLoan(book_id, member_id, due_date) {
    const client = await pool.connect();

    try {
      await client.query('BEGIN');

      const bookCheck = await client.query(
        'SELECT available_copies FROM books WHERE id = $1',
        [book_id]
      );

      if (bookCheck.rows.length === 0) {
        throw new Error('Buku tidak ditemukan.');
      }

      if (bookCheck.rows[0].available_copies <= 0) {
        throw new Error('Buku sedang tidak tersedia (stok habis).');
      }

      await client.query(
        'UPDATE books SET available_copies = available_copies - 1 WHERE id = $1',
        [book_id]
      );

      const loanQuery = `
        INSERT INTO loans (book_id, member_id, due_date) 
        VALUES ($1, $2, $3) RETURNING *
      `;

      const result = await client.query(loanQuery, [
        book_id,
        member_id,
        due_date
      ]);

      await client.query('COMMIT');
      return result.rows[0];
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },

  async getAllLoans() {
    const query = `
      SELECT l.*, b.title as book_title, m.full_name as member_name 
      FROM loans l
      JOIN books b ON l.book_id = b.id
      JOIN members m ON l.member_id = m.id
    `;

    const result = await pool.query(query);
    return result.rows;
  },

  async getTopBorrowers() {
    const query = `
      WITH member_stats AS (
        SELECT
          m.id,
          m.full_name,
          m.email,
          m.member_type,
          m.joined_at,
          COUNT(l.id)::INT AS total_loans,
          MAX(l.loan_date) AS last_loan_date
        FROM members m
        JOIN loans l ON m.id = l.member_id
        GROUP BY m.id, m.full_name, m.email, m.member_type, m.joined_at
      ),
      favorite_books AS (
        SELECT
          l.member_id,
          b.title,
          COUNT(*)::INT AS borrow_count,
          MAX(l.loan_date) AS latest_borrow_date
        FROM loans l
        JOIN books b ON l.book_id = b.id
        GROUP BY l.member_id, b.title
      ),
      ranked_books AS (
        SELECT
          member_id,
          title,
          borrow_count,
          latest_borrow_date,
          ROW_NUMBER() OVER (
            PARTITION BY member_id
            ORDER BY borrow_count DESC, latest_borrow_date DESC, title ASC
          ) AS rn
        FROM favorite_books
      )
      SELECT
        ms.id,
        ms.full_name,
        ms.email,
        ms.member_type,
        ms.joined_at,
        ms.total_loans,
        rb.title AS favorite_book,
        ms.last_loan_date
      FROM member_stats ms
      JOIN ranked_books rb
        ON ms.id = rb.member_id AND rb.rn = 1
      ORDER BY ms.total_loans DESC, ms.last_loan_date DESC
      LIMIT 3;
    `;

    const result = await pool.query(query);
    return result.rows;
  }
};