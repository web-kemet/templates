#!/usr/bin/env python3
"""Independent structural XSD check. Not Saudi business-rule/signature validation.

Install validation-only requirements from scripts/saudi-ubl-validation-requirements.txt.
Run with --prepare once to fetch pinned, checksum-checked public reference schemas
using gh. Normal runs are offline. Build the backend before running this script.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import subprocess

from lxml import etree

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / '.local/saudi-ubl21-schemas'
MANIFEST = ROOT / 'scripts/fixtures/saudi-ubl21-schema-manifest.json'
XS = 'http://www.w3.org/2001/XMLSchema'
CBC = 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2'
CAC = 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2'


def resources(prepare):
    for row in json.loads(MANIFEST.read_text()):
        destination = CACHE / row['file']
        if not destination.is_file():
            if not prepare:
                raise RuntimeError('Missing reference schema; rerun with --prepare')
            endpoint = f"repos/{row['repository']}/contents/{row['source']}?ref={row['commit']}"
            response = subprocess.run(['gh', 'api', endpoint], check=True,
                                      capture_output=True, timeout=60)
            payload = json.loads(response.stdout)
            if payload.get('encoding') != 'base64':
                raise RuntimeError('Unexpected reference encoding')
            data = base64.b64decode(payload['content'])
            if hashlib.sha256(data).hexdigest() != row['sha256']:
                raise RuntimeError('Reference checksum mismatch')
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_bytes(data)
        if hashlib.sha256(destination.read_bytes()).hexdigest() != row['sha256']:
            raise RuntimeError('Cached reference checksum mismatch: ' + row['file'])


def parser():
    return etree.XMLParser(no_network=True, resolve_entities=False, load_dtd=False)


def schema():
    # These namespaces have intentionally location-free imports in the Java
    # distribution. An umbrella supplies their real, unmodified schemas first.
    # No import is stubbed out or removed to make validation succeed.
    umbrella = etree.Element(f'{{{XS}}}schema', nsmap={'xs': XS})
    for namespace, location in [
        ('urn:un:unece:uncefact:data:specification:CoreComponentTypeSchemaModule:2', 'ccts-core.xsd'),
        ('http://www.w3.org/2000/09/xmldsig#', 'xmldsig-core.xsd'),
        ('http://uri.etsi.org/01903/v1.3.2#', 'xades132.xsd'),
        ('urn:oasis:names:specification:ubl:schema:xsd:Invoice-2', 'maindoc/UBL-Invoice-2.1.xsd'),
    ]:
        etree.SubElement(umbrella, f'{{{XS}}}import', namespace=namespace,
                         schemaLocation=(CACHE / location).as_uri())
    return etree.XMLSchema(etree.fromstring(etree.tostring(umbrella), parser()))


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--prepare', action='store_true')
    args.add_argument('--signed', action='store_true', help='Validate four synthetic signed preparations (includes XAdES 1.3.2 schema; not Saudi rules)')
    options = args.parse_args()
    resources(options.prepare)
    validator = schema()
    result = subprocess.run(['node', 'scripts/fixtures/saudi-signed-documents.cjs' if options.signed else 'scripts/fixtures/saudi-unsigned-documents.cjs'],
                            cwd=ROOT, capture_output=True, check=True, timeout=30)
    documents = json.loads(result.stdout)
    if len(documents) != (4 if options.signed else 5):
        raise RuntimeError('Unexpected fixture count')
    for item in documents:
        document = etree.fromstring(item['xml'].encode(), parser())
        validator.assertValid(document)
        print(item['name'] + ': UBL 2.1 XSD PASS')

    # Negative controls establish that this is actual structural validation,
    # not only successful XML parsing or a schema with weakened imports.
    def remove_id(doc):
        doc.remove(doc.find(f'{{{CBC}}}ID'))

    def remove_lines(doc):
        for line in doc.findall(f'{{{CAC}}}InvoiceLine'):
            doc.remove(line)

    def invalid_decimal(doc):
        doc.find(f'.//{{{CBC}}}PayableAmount').text = 'not-money'

    def missing_currency(doc):
        del doc.find(f'.//{{{CBC}}}PayableAmount').attrib['currencyID']

    def wrong_order(doc):
        doc.append(doc.find(f'{{{CBC}}}ID'))

    controls = [remove_id, remove_lines, invalid_decimal, missing_currency, wrong_order]
    if options.signed:
        def invalid_xades_time(doc):
            doc.find('.//{http://uri.etsi.org/01903/v1.3.2#}SigningTime').text = 'not-a-time'

        def missing_xades_target(doc):
            del doc.find('.//{http://uri.etsi.org/01903/v1.3.2#}QualifyingProperties').attrib['Target']

        def invalid_signature_base64(doc):
            doc.find('.//{http://www.w3.org/2000/09/xmldsig#}SignatureValue').text = 'not base64!'

        controls += [invalid_xades_time, missing_xades_target, invalid_signature_base64]
    for mutate in controls:
        doc = etree.fromstring(documents[0]['xml'].encode(), parser())
        mutate(doc)
        if validator.validate(doc):
            raise RuntimeError('Invalid structural control was accepted: ' + mutate.__name__)
        print(mutate.__name__ + ': correctly rejected')
    print(f'PASS: {len(documents)} documents and {len(controls)} negative controls. Not Saudi business-rule or ZATCA acceptance.')


if __name__ == '__main__':
    main()
