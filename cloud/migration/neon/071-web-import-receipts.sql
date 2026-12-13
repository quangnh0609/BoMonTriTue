CREATE TABLE bmt.bet_web_import_receipt (
 source varchar(32) NOT NULL,
 external_id varchar(128) NOT NULL,
 match varchar(16) NOT NULL,
 imported_by integer NOT NULL,
 imported_at timestamp without time zone NOT NULL DEFAULT bmt.business_now(),
 PRIMARY KEY(source,external_id)
);
