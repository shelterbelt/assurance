/*
 * Assurance
 * 
 * Created by Mark Johnson
 * 
 * Copyright (c) 2015 - 2023 Mark Johnson
 * 
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *    http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 * 
 */

package com.markallenjohnson.assurance.model.compare.file;

import java.io.File;
import java.io.IOException;
import java.security.NoSuchAlgorithmException;

import org.apache.logging.log4j.Logger;
import org.apache.logging.log4j.LogManager;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;

import com.markallenjohnson.assurance.model.compare.file.attributes.IFileAttributeComparer;

public class QuickCompareHashFileCompareValidator extends HashFileCompareValidator
{
	private Logger logger = LogManager.getLogger(QuickCompareHashFileCompareValidator.class);

	@Autowired
	@Qualifier("LightweightFileAttributeCompareValidator")
	protected IFileAttributeComparer attributeComparer;

	public QuickCompareHashFileCompareValidator()
	{
	}

	@Override
	public boolean compare(File file1, File file2, boolean includeTimestamps, boolean includeAdvancedAttributes) throws NoSuchAlgorithmException, IOException
	{
		logger.info("Using Lightweight SHA-384 Validator");

		if (this.areFilesComparable(file1, file2))
		{
			if (attributeComparer.compareFileAttributes(file1, file2, includeTimestamps, includeAdvancedAttributes))
			{
				return this.performHashCompare(file1, file2);
			}
		}

		return false;
	}
}
